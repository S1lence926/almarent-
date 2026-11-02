export const DISTRICTS = [
  'Есіл', 'Алматы', 'Бостандық', 'Медеу',
  'Наурызбай', 'Турксіб', 'Жетісу', 'Алатау',
] as const;
export type District = typeof DISTRICTS[number];