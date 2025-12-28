// src/events/order-events.js
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');

class OrderEvents {
  static orderCreatedSchema = Joi.object({
    orderId: Joi.string().uuid().required(),
    customerId: Joi.string().uuid().required(),
    items: Joi.array().items(
      Joi.object({
        productId: Joi.string().uuid().required(),
        quantity: Joi.number().integer().min(1).required(),
        price: Joi.number().positive().required()
      })
    ).min(1).required(),
    totalAmount: Joi.number().positive().required(),
    timestamp: Joi.date().iso().required(),
    correlationId: Joi.string().uuid().required()
  });

  static stockReservedSchema = Joi.object({
    orderId: Joi.string().uuid().required(),
    stockReservationId: Joi.string().uuid().required(),
    reservedUntil: Joi.date().iso().required(),
    correlationId: Joi.string().uuid().required()
  });

  static stockFailedSchema = Joi.object({
    orderId: Joi.string().uuid().required(),
    reason: Joi.string().required(),
    unavailableProducts: Joi.array().items(Joi.string().uuid()),
    correlationId: Joi.string().uuid().required()
  });

  static createOrderCreatedEvent(orderData) {
    const event = {
      orderId: orderData.orderId || uuidv4(),
      customerId: orderData.customerId,
      items: orderData.items,
      totalAmount: orderData.totalAmount,
      timestamp: new Date().toISOString(),
      correlationId: orderData.correlationId || uuidv4(),
      eventType: 'OrderCreated',
      version: '1.0.0'
    };

    const { error } = this.orderCreatedSchema.validate(event);
    if (error) {
      throw new Error(`Invalid OrderCreated event: ${error.message}`);
    }

    return event;
  }

  static validateEvent(event, schema) {
    const { error } = schema.validate(event);
    if (error) {
      throw new Error(`Event validation failed: ${error.message}`);
    }
    return true;
  }
}

module.exports = OrderEvents;
