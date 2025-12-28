// stock-service/src/producers/stock-producer.js
const kafkaConfig = require('../config/kafka');
const logger = require('../utils/logger');
const promClient = require('prom-client');

const publishCounter = new promClient.Counter({
  name: 'stock_kafka_publish_total',
  help: 'Total stock Kafka publish attempts',
  labelNames: ['topic', 'status']
});

class StockProducer {
  constructor() {
    this.topics = {
      STOCK_RESERVED: process.env.STOCK_RESERVED_TOPIC || 'stock-reserved',
      STOCK_FAILED: process.env.STOCK_FAILED_TOPIC || 'stock-failed',
      STOCK_RELEASED: process.env.STOCK_RELEASED_TOPIC || 'stock-released'
    };
  }

  async publishStockReserved(event) {
    return this.publishEvent(this.topics.STOCK_RESERVED, 'StockReserved', event);
  }

  async publishStockFailed(event) {
    return this.publishEvent(this.topics.STOCK_FAILED, 'StockFailed', event);
  }

  async publishStockReleased(event) {
    return this.publishEvent(this.topics.STOCK_RELEASED, 'StockReleased', event);
  }

  async publishEvent(topic, eventType, event) {
    try {
      const message = {
        key: event.orderId,
        value: JSON.stringify({
          ...event,
          eventType,
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }),
        headers: {
          'event-type': eventType,
          'correlation-id': event.correlationId,
          'timestamp': new Date().toISOString(),
          'source': 'stock-service'
        }
      };

      await kafkaConfig.producer.send({
        topic,
        messages: [message],
        acks: -1,
        timeout: 5000
      });

      logger.info(`${eventType} published successfully`, {
        orderId: event.orderId,
        correlationId: event.correlationId,
        topic
      });

      publishCounter.inc({ topic, status: 'success' });
      return { success: true };

    } catch (error) {
      logger.error(`Failed to publish ${eventType}`, {
        error: error.message,
        orderId: event.orderId,
        correlationId: event.correlationId
      });

      publishCounter.inc({ topic, status: 'failure' });
      
      // Store in local database for retry
      await this.storeFailedEvent(topic, event, error);
      
      throw error;
    }
  }

  async storeFailedEvent(topic, event, error) {
    // Store in Redis or database for manual retry
    const failedEvent = {
      topic,
      event,
      error: error.message,
      timestamp: new Date().toISOString(),
      retryCount: 0
    };
    
    logger.warn('Event stored for retry', { topic, orderId: event.orderId });
    // Implementation depends on your storage choice
  }

  async disconnect() {
    try {
      await kafkaConfig.producer.disconnect();
      logger.info('Stock producer disconnected');
    } catch (error) {
      logger.error('Error disconnecting stock producer:', error);
    }
  }
}

module.exports = new StockProducer();
