import type { ExpenseCategory, GiftStatus, GuestGroup, PaymentMethod, RsvpStatus, Side } from '../types';

export const SIDE_LABEL: Record<Side, string> = { groom: 'Nhà trai', bride: 'Nhà gái' };

export const GROUP_LABEL: Record<GuestGroup, string> = {
  family: 'Họ hàng',
  friend: 'Bạn bè',
  colleague: 'Đồng nghiệp',
  neighbor: 'Hàng xóm',
  parentsFriend: 'Bạn của bố mẹ',
  vip: 'VIP',
  other: 'Khác',
};

export const RSVP_LABEL: Record<RsvpStatus, string> = {
  confirmed: 'Sẽ đến',
  pending: 'Chờ xác nhận',
  declined: 'Không đến',
};

export const RSVP_COLOR: Record<RsvpStatus, 'success' | 'warning' | 'default'> = {
  confirmed: 'success',
  pending: 'warning',
  declined: 'default',
};

export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'Tiền mặt', transfer: 'Chuyển khoản' };

export const GIFT_STATUS_LABEL: Record<GiftStatus, string> = {
  none: 'Chưa có',
  pending: 'Hứa gửi',
  received: 'Đã nhận',
};

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  venue: 'Nhà hàng / Sảnh',
  catering: 'Cỗ / Mâm',
  decoration: 'Hoa & Trang trí',
  photo: 'Chụp ảnh / Quay phim',
  attire: 'Trang phục / Makeup',
  ring: 'Nhẫn cưới',
  other: 'Phát sinh khác',
};

export const entries = <K extends string, V>(r: Record<K, V>) => Object.entries(r) as [K, V][];
