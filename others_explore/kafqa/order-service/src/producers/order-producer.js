// src/producers/order-producer.js
const kafkaConfig = require('../config/kafka');
const logger = require('../utils/logger');
const OrderEvents = require('../events/order-events');
const promClient = require('prom-client');

const publishCounter = new promClient.Counter({
  name: 'kafka_publish_total',
  help: 'Total Kafka publish attempts',
  labelNames: ['topic', 'status']
});

const publishDuration = new promClient.Histogram({
  name: 'kafka_publish_duration_seconds',
  help: 'Kafka publish duration in seconds',
  labelNames: ['topic']
});

class OrderProducer {
  constructor() {
    this.topics = {
      ORDER_CREATED: process.env.ORDER_CREATED_TOPIC || 'orders-created',
      ORDER_CANCELLED: process.env.ORDER_CANCELLED_TOPIC || 'orders-cancelled'
    };
  }

  async publishOrderCreated(orderData) {
    const endTimer = publishDuration.startTimer({ topic: this.topics.ORDER_CREATED });
    
    try {
      // Create validated event
      const event = OrderEvents.createOrderCreatedEvent(orderData);
      
      // Prepare message with headers
      const message = {
        key: event.orderId, // Partition by orderId
        value: JSON.stringify(event),
        headers: {
          'event-type': 'OrderCreated',
          'correlation-id': event.correlationId,
          'timestamp': event.timestamp,
          'version': '1.0.0',
          'source': 'order-service'
        }
      };

      // Send to Kafka with retry logic
      await kafkaConfig.producer.send({
        topic: this.topics.ORDER_CREATED,
        messages: [message],
        acks: -1, // All replicas must acknowledge
        timeout: 5000
      });

      logger.info(`OrderCreated published successfully: ${event.orderId}`, {
        orderId: event.orderId,
        correlationId: event.correlationId
      });

      publishCounter.inc({ topic: this.topics.ORDER_CREATED, status: 'success' });
      return { success: true, event };

    } catch (error) {
      logger.error(`Failed to publish OrderCreated: ${orderData.orderId}`, {
        error: error.message,
        orderId: orderData.orderId,
        correlationId: orderData.correlationId
      });

      publishCounter.inc({ topic: this.topics.ORDER_CREATED, status: 'failure' });
      
      // Implement dead letter queue or retry mechanism
      await this.handlePublishFailure(orderData, error);
      
      throw new Error(`Failed to publish order: ${error.message}`);
    } finally {
      endTimer();
    }
  }

  async handlePublishFailure(orderData, error) {
    // Store in local database for later retry
    // Or publish to dead letter topic
    logger.warn('Handling publish failure', {
      orderId: orderData.orderId,
      error: error.message
    });
    
    // Example: Store in Redis for retry
    // await redisClient.set(`retry:order:${orderData.orderId}`, JSON.stringify(orderData));
  }

  async disconnect() {
    try {
      await kafkaConfig.producer.disconnect();
      logger.info('Order producer disconnected');
    } catch (error) {
      logger.error('Error disconnecting producer:', error);
    }
  }
}

module.exports = new OrderProducer();
