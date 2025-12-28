// src/routes/orders.js
const express = require('express');
const router = express.Router();
const Joi = require('joi');
const orderProducer = require('../producers/order-producer');
const logger = require('../utils/logger');

// Validation schema
const createOrderSchema = Joi.object({
  customerId: Joi.string().uuid().required(),
  items: Joi.array().items(
    Joi.object({
      productId: Joi.string().uuid().required(),
      quantity: Joi.number().integer().min(1).required(),
      price: Joi.number().positive().required()
    })
  ).min(1).required(),
  shippingAddress: Joi.object({
    street: Joi.string().required(),
    city: Joi.string().required(),
    country: Joi.string().required(),
    postalCode: Joi.string().required()
  }).required()
});

// Create order endpoint
router.post('/', async (req, res) => {
  const { error, value } = createOrderSchema.validate(req.body);
  
  if (error) {
    return res.status(400).json({
      error: 'Validation Error',
      message: error.details[0].message,
      correlationId: req.correlationId
    });
  }

  try {
    // Calculate total amount
    const totalAmount = value.items.reduce((sum, item) => 
      sum + (item.price * item.quantity), 0
    );

    // Prepare order data
    const orderData = {
      customerId: value.customerId,
      items: value.items,
      totalAmount,
      shippingAddress: value.shippingAddress,
      correlationId: req.correlationId
    };

    // Publish order created event
    const result = await orderProducer.publishOrderCreated(orderData);

    // Return immediate response (async processing)
    res.status(202).json({
      message: 'Order created and being processed',
      orderId: result.event.orderId,
      correlationId: req.correlationId,
      timestamp: new Date().toISOString(),
      _links: {
        status: `/api/v1/orders/${result.event.orderId}/status`,
        cancel: `/api/v1/orders/${result.event.orderId}/cancel`
      }
    });

  } catch (error) {
    logger.error('Failed to create order:', {
      error: error.message,
      correlationId: req.correlationId
    });

    res.status(500).json({
      error: 'Order Creation Failed',
      message: 'Failed to process order. Please try again.',
      correlationId: req.correlationId
    });
  }
});

// Get order status
router.get('/:orderId/status', async (req, res) => {
  const { orderId } = req.params;
  
  // In production, you'd query a database
  // For now, return mock status
  res.json({
    orderId,
    status: 'processing',
    lastUpdated: new Date().toISOString(),
    correlationId: req.correlationId
  });
});

// Cancel order
router.post('/:orderId/cancel', async (req, res) => {
  const { orderId } = req.params;
  
  try {
    // Publish order cancelled event
    await orderProducer.publishOrderCancelled({
      orderId,
      reason: req.body.reason || 'User requested cancellation',
      correlationId: req.correlationId
    });

    res.json({
      message: 'Order cancellation requested',
      orderId,
      correlationId: req.correlationId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Failed to cancel order:', {
      orderId,
      error: error.message,
      correlationId: req.correlationId
    });

    res.status(500).json({
      error: 'Cancellation Failed',
      message: 'Failed to process cancellation',
      correlationId: req.correlationId
    });
  }
});

// Health endpoint for orders
router.get('/health', (req, res) => {
  res.json({
    service: 'order-api',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    correlationId: req.correlationId
  });
});

module.exports = router;
