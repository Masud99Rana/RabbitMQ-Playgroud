// src/consumers/stock-consumer.js (in stock-service)
const kafkaConfig = require('../config/kafka');
const logger = require('../utils/logger');
const OrderEvents = require('../events/order-events');
const promClient = require('prom-client');

const consumeCounter = new promClient.Counter({
  name: 'kafka_consume_total',
  help: 'Total Kafka consumption attempts',
  labelNames: ['topic', 'status']
});

const processingDuration = new promClient.Histogram({
  name: 'order_processing_duration_seconds',
  help: 'Order processing duration in seconds',
  labelNames: ['status']
});

class StockConsumer {
  constructor(stockService, stockProducer) {
    this.stockService = stockService;
    this.stockProducer = stockProducer;
    this.topics = {
      ORDER_CREATED: process.env.ORDER_CREATED_TOPIC || 'orders-created'
    };
    this.isRunning = false;
  }

  async start() {
    if (this.isRunning) {
      logger.warn('Consumer is already running');
      return;
    }

    try {
      await kafkaConfig.connectConsumer();
      
      await kafkaConfig.consumer.subscribe({
        topic: this.topics.ORDER_CREATED,
        fromBeginning: false
      });

      await kafkaConfig.consumer.run({
        eachMessage: async ({ topic, partition, message, heartbeat }) => {
          await this.processMessage(message, heartbeat);
        },
        autoCommit: false,
        partitionsConsumedConcurrently: 3
      });

      this.isRunning = true;
      logger.info('Stock consumer started successfully');

      // Handle graceful shutdown
      process.on('SIGTERM', () => this.stop());
      process.on('SIGINT', () => this.stop());

    } catch (error) {
      logger.error('Failed to start consumer:', error);
      throw error;
    }
  }

  async processMessage(message, heartbeat) {
    const endTimer = processingDuration.startTimer();
    let commitNeeded = false;

    try {
      // Parse and validate message
      const event = JSON.parse(message.value.toString());
      
      // Validate event schema
      OrderEvents.validateEvent(event, OrderEvents.orderCreatedSchema);
      
      // Extract correlation ID from headers
      const correlationId = message.headers?.['correlation-id']?.toString() || event.correlationId;
      
      logger.info(`Processing OrderCreated: ${event.orderId}`, {
        orderId: event.orderId,
        correlationId,
        partition: message.partition,
        offset: message.offset
      });

      // Send heartbeat to prevent rebalance
      await heartbeat();

      // Business logic: Reserve stock
      const reservationResult = await this.stockService.reserveStock(
        event.orderId,
        event.items,
        correlationId
      );

      // Publish result event
      if (reservationResult.success) {
        await this.stockProducer.publishStockReserved({
          orderId: event.orderId,
          stockReservationId: reservationResult.reservationId,
          reservedUntil: reservationResult.reservedUntil,
          correlationId
        });
      } else {
        await this.stockProducer.publishStockFailed({
          orderId: event.orderId,
          reason: reservationResult.reason,
          unavailableProducts: reservationResult.unavailableProducts,
          correlationId
        });
      }

      commitNeeded = true;
      consumeCounter.inc({ topic: this.topics.ORDER_CREATED, status: 'success' });
      endTimer({ status: 'success' });

    } catch (error) {
      logger.error(`Failed to process message: ${error.message}`, {
        offset: message.offset,
        partition: message.partition,
        error: error.stack
      });

      consumeCounter.inc({ topic: this.topics.ORDER_CREATED, status: 'failure' });
      endTimer({ status: 'failure' });

      // Implement retry logic or send to DLQ
      await this.handleProcessingError(message, error);
    } finally {
      if (commitNeeded) {
        await kafkaConfig.consumer.commitOffsets([{
          topic: message.topic,
          partition: message.partition,
          offset: (parseInt(message.offset) + 1).toString()
        }]);
      }
    }
  }

  async handleProcessingError(message, error) {
    // Send to dead letter queue
    const dlqMessage = {
      originalMessage: message.value.toString(),
      error: error.message,
      timestamp: new Date().toISOString(),
      topic: message.topic,
      partition: message.partition,
      offset: message.offset
    };

    // Publish to DLQ topic
    await kafkaConfig.producer.send({
      topic: `${this.topics.ORDER_CREATED}-dlq`,
      messages: [{
        key: message.key.toString(),
        value: JSON.stringify(dlqMessage)
      }]
    });

    logger.warn('Message sent to DLQ', {
      topic: message.topic,
      offset: message.offset
    });
  }

  async stop() {
    try {
      this.isRunning = false;
      await kafkaConfig.consumer.disconnect();
      logger.info('Stock consumer stopped gracefully');
    } catch (error) {
      logger.error('Error stopping consumer:', error);
    }
  }
}

module.exports = StockConsumer;
