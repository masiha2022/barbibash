/** @ts-nocheck — domain section; types via AdminPanel context */
/**
 * AdminOrdersSection — دامنه سفارش‌ها
 */
import { AdminOrdersPanel } from '../AdminOrdersPanel';
import { useAdminPanel } from './adminContext';

export function AdminOrdersSection() {
  const {
    orders,
    setOrders,
    onNotify,
    downloadAuthedFile,
    orderStatusFilter,
    setOrderStatusFilter,
  } = useAdminPanel();

  return (
    <AdminOrdersPanel
      orders={orders}
      setOrders={setOrders}
      onNotify={onNotify}
      downloadAuthedFile={downloadAuthedFile}
      orderStatusFilter={orderStatusFilter}
      setOrderStatusFilter={setOrderStatusFilter}
    />
  );
}
