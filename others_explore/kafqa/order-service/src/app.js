// src/app.js
require('express-async-errors');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const promClient = require('prom-client');
const kafkaConfig = require('./config/kafka');
const orderProducer = require('./producers/order-producer');
const logger = require('./utils/logger');
const orderRoutes = require('./routes/orders');

class App {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3000;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupMetrics();
    this.setupErrorHandling();
  }

  setupMiddleware() {
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    
    // Correlation ID middleware
    this.app.use((req, res, next) => {
      req.correlationId = req.headers['x-correlation-id'] || require('uuid').v4();
      res.setHeader('x-correlation-id', req.correlationId);
      next();
    });

    // Request logging
    this.app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`$${req.method} $${req.url} $${res.statusCode} $${duration}ms`, {
          correlationId: req.correlationId,
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          duration,
          userAgent: req.get('user-agent')
        });
      });
      next();
    });
  }

  setupRoutes() {
    this.app.use('/api/v1/orders', orderRoutes);
    
    // Health check endpoint
    this.app.get('/health', async (req, res) => {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'order-service',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        kafka: 'connected'
      };

      try {
        // Check Kafka connectivity
        await kafkaConfig.producer.send({
          topic: 'health-check',
          messages: [{ value: 'ping' }]
        });
      } catch (error) {
        health.kafka = 'disconnected';
        health.status = 'degraded';
      }

      res.status(health.status === 'healthy' ? 200 : 503).json(health);
    });

    // Metrics endpoint
    this.app.get('/metrics', async (req, res) => {
      try {
        res.set('Content-Type', promClient.register.contentType);
        const metrics = await promClient.register.metrics();
        res.end(metrics);
      } catch (error) {
        res.status(500).json({ error: 'Failed to collect metrics' });
      }
    });

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        service: 'Order Service',
        version: '1.0.0',
        endpoints: {
          orders: '/api/v1/orders',
          health: '/health',
          metrics: '/metrics'
        }
      });
    });
  }

  setupMetrics() {
    // Default metrics
    promClient.collectDefaultMetrics({
      timeout: 5000,
      register: promClient.register
    });

    // Custom metrics
    this.httpRequestDuration = new promClient.Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.1, 0.5, 1, 2, 5]
    });

    // Add metrics middleware
    this.app.use((req, res, next) => {
      const end = this.httpRequestDuration.startTimer();
      res.on('finish', () => {
        end({
          method: req.method,
          route: req.route?.path || req.path,
          status_code: res.statusCode
        });
      });
      next();
    });
  }

  setupErrorHandling() {
    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route $${req.method} $${req.url} not found`,
        correlationId: req.correlationId,
        timestamp: new Date().toISOString()
      });
    });

    // Global error handler
    this.app.use((error, req, res, next) => {
      logger.error('Unhandled error:', {
        error: error.message,
        stack: error.stack,
        correlationId: req.correlationId,
        url: req.url,
        method: req.method
      });

      const statusCode = error.statusCode || 500;
      const response = {
        error: error.name || 'Internal Server Error',
        message: error.message || 'Something went wrong',
        correlationId: req.correlationId,
        timestamp: new Date().toISOString()
      };

      // Don't expose stack trace in production
      if (process.env.NODE_ENV !== 'production') {
        response.stack = error.stack;
      }

      res.status(statusCode).json(response);
    });
  }

  async initialize() {
    try {
      // Initialize Kafka
      await kafkaConfig.connectProducer();
      await kafkaConfig.createTopics([
        { name: 'orders-created', partitions: 3, replicationFactor: 1 },
        { name: 'stock-reserved', partitions: 3, replicationFactor: 1 },
        { name: 'stock-failed', partitions: 3, replicationFactor: 1 },
        { name: 'orders-created-dlq', partitions: 1, replicationFactor: 1 }
      ]);

      logger.info('Kafka initialization completed');
    } catch (error) {
      logger.error('Failed to initialize Kafka:', error);
      throw error;
    }
  }

  start() {
    this.app.listen(this.port, () => {
      logger.info(`Order service started on port ${this.port}`, {
        port: this.port,
        nodeEnv: process.env.NODE_ENV,
        pid: process.pid
      });
    });

    // Graceful shutdown
    process.on('SIGTERM', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());
  }

  async shutdown() {
    logger.info('Shutting down order service...');
    
    try {
      await orderProducer.disconnect();
      logger.info('Kafka producer disconnected');
      
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }
}

module.exports = App;
