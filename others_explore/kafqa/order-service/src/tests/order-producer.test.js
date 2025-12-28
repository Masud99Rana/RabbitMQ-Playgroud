// tests/order-producer.test.js
const orderProducer = require('../src/producers/order-producer');
const kafkaConfig = require('../src/config/kafka');
const logger = require('../src/utils/logger');

jest.mock('../src/config/kafka');
jest.mock('../src/utils/logger');

describe('Order Producer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    kafkaConfig.producer.send = jest.fn();
    kafkaConfig.producer.disconnect = jest.fn();
  });

  test('should publish order created event successfully', async () => {
    const mockSend = jest.fn().mockResolvedValue([{ topicName: 'orders-created' }]);
    kafkaConfig.producer.send = mockSend;

    const orderData = {
      customerId: '123e4567-e89b-12d3-a456-426614174000',
      items: [
        { productId: '456e4567-e89b-12d3-a456-426614174001', quantity: 2, price: 29.99 }
      ],
      totalAmount: 59.98,
      correlationId: '789e4567-e89b-12d3-a456-426614174002'
    };

    const result = await orderProducer.publishOrderCreated(orderData);

    expect(result.success).toBe(true);
    expect(mockSend).toHaveBeenCalledWith({
      topic: 'orders-created',
      messages: expect.arrayContaining([
        expect.objectContaining({
          key: expect.any(String),
          value: expect.stringContaining('OrderCreated'),
          headers: expect.objectContaining({
            'event-type': 'OrderCreated',
            'correlation-id': orderData.correlationId
          })
        })
      ]),
      acks: -1,
      timeout: 5000
    });
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining('OrderCreated published successfully'),
      expect.any(Object)
    );
  });

  test('should handle publish failure', async () => {
    const error = new Error('Kafka connection failed');
    kafkaConfig.producer.send = jest.fn().mockRejectedValue(error);

    const orderData = {
      customerId: '123e4567-e89b-12d3-a456-426614174000',
      items: [{ productId: '456e4567-e89b-12d3-a456-426614174001', quantity: 1, price: 19.99 }],
      totalAmount: 19.99,
      correlationId: '789e4567-e89b-12d3-a456-426614174002'
    };

    await expect(orderProducer.publishOrderCreated(orderData)).rejects.toThrow(
      'Failed to publish order: Kafka connection failed'
    );

    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('Failed to publish OrderCreated'),
      expect.objectContaining({
        error: 'Kafka connection failed',
        orderId: expect.any(String)
      })
    );
  });

  test('should disconnect producer gracefully', async () => {
    await orderProducer.disconnect();
    expect(kafkaConfig.producer.disconnect).toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith('Order producer disconnected');
  });
});
