<?php
/**
 * Plugin Name: Mộc Chi Thảo - kiểm tra kho khi đặt đơn
 * Description: Giữ hàng trong ERP trước khi WooCommerce xử lý thanh toán.
 */
defined('ABSPATH') || exit;

function mct_reserve_before_payment($order) {
    if (!defined('MCT_ERP_WEBHOOK_URL') || !defined('MCT_ERP_WEBHOOK_SECRET')) {
        throw new Exception('Chưa cấu hình kết nối kho Mộc Chi Thảo.');
    }
    $lines = [];
    foreach ($order->get_items() as $item) {
        $product = $item->get_product();
        $lines[] = [
            'sku' => $product ? $product->get_sku() : '',
            'quantity' => $item->get_quantity(),
            'total' => $item->get_total(),
        ];
    }
    $payload = wp_json_encode([
        'id' => $order->get_id(), 'status' => 'pending', 'currency' => $order->get_currency(),
        'billing' => ['first_name' => $order->get_billing_first_name(),
                      'last_name' => $order->get_billing_last_name(), 'phone' => $order->get_billing_phone()],
        'line_items' => $lines,
        'shipping' => ['address_1' => $order->get_shipping_address_1() ?: $order->get_billing_address_1(),
                       'address_2' => $order->get_shipping_address_2() ?: $order->get_billing_address_2(),
                       'city' => $order->get_shipping_city() ?: $order->get_billing_city()],
    ]);
    $result = wp_safe_remote_post(MCT_ERP_WEBHOOK_URL, [
        'timeout' => 12, 'redirection' => 0, 'body' => $payload,
        'headers' => ['Content-Type' => 'application/json',
                      'X-WC-Webhook-Signature' => base64_encode(hash_hmac('sha256', $payload, MCT_ERP_WEBHOOK_SECRET, true))],
    ]);
    $answer = is_wp_error($result) ? [] : json_decode(wp_remote_retrieve_body($result), true);
    if (is_wp_error($result) || wp_remote_retrieve_response_code($result) !== 200 ||
        !in_array($answer['status'] ?? '', ['pending', 'confirmed'], true)) {
        throw new Exception('Chưa thể giữ hàng trong kho. Vui lòng kiểm tra số lượng và thử lại.');
    }
}
add_action('woocommerce_checkout_order_created', 'mct_reserve_before_payment');
add_action('woocommerce_store_api_checkout_order_processed', 'mct_reserve_before_payment');
