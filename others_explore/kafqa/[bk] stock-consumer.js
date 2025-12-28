// order-service/src/consumers/stock-consumer.js
const kafkaConfig = require('../config/kafka');
const logger = require('../utils/logger');
const OrderEvents = require('../events/order-events');
const promClient = require('prom-client');

const consumeCounter = new promClient.Counter({
  name: 'order_kafka_consume_total',
  help: 'Total order Kafka consumption attempts',
  labelNames: ['topic', 'status']
});

class OrderConsumer {
  constructor(orderService) {
    this.orderService = orderService;
    this.topics = {
      STOCK_RESERVED: process.env.STOCK_RESERVED_TOPIC || 'stock-reserved',
      STOCK_FAILED: process.env.STOCK_FAILED_TOPIC || 'stock-failed'
    };
    this.isRunning = false;
  }

  async start() {
    if (this.isRunning) {
      logger.warn('Order consumer is already running');
      return;
    }

    try {
      await kafkaConfig.connectConsumer();
      
      await kafkaConfig.consumer.subscribe({
        topics: [this.topics.STOCK_RESERVED, this.topics.STOCK_FAILED],
        fromBeginning: false
      });

      await kafkaConfig.consumer.run({
        eachMessage: async ({ topic, partition, message, heartbeat }) => {
          await this.processMessage(topic, message, heartbeat);
        },
        autoCommit: false,
        partitionsConsumedConcurrently: 2
      });

      this.isRunning = true;
      logger.info('Order consumer started successfully');

      // Handle graceful shutdown
      process.on('SIGTERM', () => this.stop());
      process.on('SIGINT', () => this.stop());

    } catch (error) {
      logger.error('Failed to start order consumer:', error);
      throw error;
    }
  }

  async processMessage(topic, message, heartbeat) {
    try {
      const event = JSON.parse(message.value.toString());
      const correlationId = message.headers?.['correlation-id']?.toString() || event.correlationId;

      logger.info(`Processing ${topic} event`, {
        orderId: event.orderId,
        correlationId,
        topic,
        partition: message.partition,
        offset: message.offset
      });

      await heartbeat();

      // Route to appropriate handler based on topic
      switch (topic) {
        case this.topics.STOCK_RESERVED:
          await this.handleStockReserved(event, correlationId);
          break;
        case this.topics.STOCK_FAILED:
          await this.handleStockFailed(event, correlationId);
          break;
        default:
          logger.warn(`Unknown topic: ${topic}`);
      }

      // Commit offset
      await kafkaConfig.consumer.commitOffsets([{
        topic,
        partition: message.partition,
        offset: (parseInt(message.offset) + 1).toString()
      }]);

      consumeCounter.inc({ topic, status: 'success' });

    } catch (error) {
      logger.error(`Failed to process message from ${topic}`, {
        error: error.message,
        offset: message.offset,
        partition: message.partition
      });

      consumeCounter.inc({ topic, status: 'failure' });
      await this.handleProcessingError(topic, message, error);
    }
  }

  async handleStockReserved(event, correlationId) {
    try {
      OrderEvents.validateEvent(event, OrderEvents.stockReservedSchema);
      
      // Update order status in database
      await this.orderService.updateOrderStatus(event.orderId, {
        status: 'stock_reserved',
        stockReservationId: event.stockReservationId,
        reservedUntil: event.reservedUntil,
        updatedAt: new Date().toISOString()
      });

      logger.info('Order stock reserved', {
        orderId: event.orderId,
        reservationId: event.stockReservationId,
        correlationId
      });

      // Trigger next step (e.g., payment processing)
      await this.orderService.initiatePayment(event.orderId, correlationId);

    } catch (error) {
      logger.error('Failed to handle stock reserved event', {
        orderId: event.orderId,
        error: error.message,
        correlationId
      });
      throw error;
    }
  }

  async handleStockFailed(event, correlationId) {
    try {
      OrderEvents.validateEvent(event, OrderEvents.stockFailedSchema);
      
      // Update order status to failed
      await this.orderService.updateOrderStatus(event.orderId, {
        status: 'stock_failed',
        failureReason: event.reason,
        unavailableProducts: event.unavailableProducts,
        updatedAt: new Date().toISOString()
      });

      logger.info('Order stock failed', {
        orderId: event.orderId,
        reason: event.reason,
        correlationId
      });

      // Notify customer
      await this.orderService.notifyCustomer(event.orderId, {
        type: 'stock_unavailable',
        reason: event.reason,
        products: event.unavailableProducts
      });

    } catch (error) {
      logger.error('Failed to handle stock failed event', {
        orderId: event.orderId,
        error: error.message,
        correlationId
      });
      throw error;
    }
  }

  async handleProcessingError(topic, message, error) {
    // Send to DLQ
    const dlqMessage = {
      originalTopic: topic,
      originalMessage: message.value.toString(),
      error: error.message,
      timestamp: new Date().toISOString(),
      partition: message.partition,
      offset: message.offset
    };

    await kafkaConfig.producer.send({
      topic: `${topic}-dlq`,
      messages: [{
        key: message.key.toString(),
        value: JSON.stringify(dlqMessage)
      }]
    });

    logger.warn('Message sent to DLQ', { topic, offset: message.offset });
  }

  async stop() {
    try {
      this.isRunning = false;
      await kafkaConfig.consumer.disconnect();
      logger.info('Order consumer stopped gracefully');
    } catch (error) {
      logger.error('Error stopping order consumer:', error);
    }
  }
}

module.exports = OrderConsumer;
