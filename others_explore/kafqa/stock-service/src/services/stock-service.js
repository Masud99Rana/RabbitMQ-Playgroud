// stock-service/src/services/stock-service.js
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class StockService {
  constructor() {
    this.inventory = new Map(); // In production, use Redis or database
    this.reservations = new Map();
  }

  async reserveStock(orderId, items, correlationId) {
    logger.info('Reserving stock', { orderId, correlationId });

    const unavailableProducts = [];
    const reservedItems = [];

    // Check availability for each item
    for (const item of items) {
      const available = await this.checkAvailability(item.productId, item.quantity);
      
      if (!available) {
        unavailableProducts.push(item.productId);
      } else {
        reservedItems.push(item);
      }
    }

    if (unavailableProducts.length > 0) {
      return {
        success: false,
        reason: 'Insufficient stock',
        unavailableProducts,
        correlationId
      };
    }

    // Create reservation
    const reservationId = uuidv4();
    const reservedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    for (const item of reservedItems) {
      await this.reduceStock(item.productId, item.quantity);
      this.reservations.set(reservationId, {
        orderId,
        productId: item.productId,
        quantity: item.quantity,
        reservedUntil,
        correlationId
      });
    }

    logger.info('Stock reserved successfully', {
      orderId,
      reservationId,
      correlationId
    });

    return {
      success: true,
      reservationId,
      reservedUntil: reservedUntil.toISOString(),
      correlationId
    };
  }

  async checkAvailability(productId, quantity) {
    // Mock implementation - in production, query database
    const currentStock = this.inventory.get(productId) || 100;
    return currentStock >= quantity;
  }

  async reduceStock(productId, quantity) {
    const currentStock = this.inventory.get(productId) || 100;
    this.inventory.set(productId, currentStock - quantity);
  }

  async releaseStock(reservationId) {
    const reservation = this.reservations.get(reservationId);
    
    if (!reservation) {
      logger.warn('Reservation not found', { reservationId });
      return false;
    }

    // Return stock to inventory
    const currentStock = this.inventory.get(reservation.productId) || 100;
    this.inventory.set(reservation.productId, currentStock + reservation.quantity);
    
    this.reservations.delete(reservationId);
    
    logger.info('Stock released', { reservationId });
    return true;
  }

  async getInventoryStatus() {
    return Array.from(this.inventory.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
      lastUpdated: new Date().toISOString()
    }));
  }
}

module.exports = StockService;
