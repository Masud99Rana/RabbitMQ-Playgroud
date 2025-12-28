// src/config/kafka.js
const { Kafka } = require('kafkajs');
const logger = require('../utils/logger');

class KafkaConfig {
  constructor() {
    this.kafka = new Kafka({
      clientId: process.env.KAFKA_CLIENT_ID || 'order-service',
      brokers: process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'],
      logLevel: 1, // ERROR level
      retry: {
        initialRetryTime: 100,
        retries: 8,
        maxRetryTime: 30000,
        factor: 2
      }
    });
    
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false,
      transactionTimeout: 30000,
      idempotent: true
    });
    
    this.consumer = this.kafka.consumer({
      groupId: process.env.KAFKA_CONSUMER_GROUP || 'order-service-group',
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
      maxBytesPerPartition: 1048576, // 1MB
      readUncommitted: false
    });
    
    this.admin = this.kafka.admin();
  }

  async connectProducer() {
    try {
      await this.producer.connect();
      logger.info('Kafka producer connected successfully');
    } catch (error) {
      logger.error('Failed to connect Kafka producer:', error);
      throw error;
    }
  }

  async connectConsumer() {
    try {
      await this.consumer.connect();
      logger.info('Kafka consumer connected successfully');
    } catch (error) {
      logger.error('Failed to connect Kafka consumer:', error);
      throw error;
    }
  }

  async createTopics(topics) {
    try {
      await this.admin.connect();
      const existingTopics = await this.admin.listTopics();
      
      const topicsToCreate = topics.filter(topic => !existingTopics.includes(topic.name));
      
      if (topicsToCreate.length > 0) {
        await this.admin.createTopics({
          topics: topicsToCreate.map(topic => ({
            topic: topic.name,
            numPartitions: topic.partitions || 3,
            replicationFactor: topic.replicationFactor || 1,
            configEntries: [
              { name: 'retention.ms', value: '604800000' }, // 7 days
              { name: 'cleanup.policy', value: 'delete' }
            ]
          }))
        });
        logger.info(`Created topics: ${topicsToCreate.map(t => t.name).join(', ')}`);
      }
      
      await this.admin.disconnect();
    } catch (error) {
      logger.error('Failed to create topics:', error);
      throw error;
    }
  }
}

module.exports = new KafkaConfig();
