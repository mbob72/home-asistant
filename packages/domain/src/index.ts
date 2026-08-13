export type OperationalStatus = 'normal' | 'warning' | 'major' | 'critical' | 'offline';

export type ServiceSite = {
  id: string;
  name: string;
  region: string;
  timezone: string;
  latitude: number;
  longitude: number;
  status: OperationalStatus;
  activeIncidents: number;
  lastUpdatedLabel: string;
  summary: string;
};

export type ResidentRoom = {
  id: string;
  name: string;
  floor: 1 | 2;
  temperature: number;
  lightOn: boolean;
  status: 'normal' | 'warning';
};

export const serviceSites: readonly ServiceSite[] = [
  {
    id: 'site-h01',
    name: 'North House',
    region: 'Московская область',
    timezone: 'Europe/Moscow',
    latitude: 55.755,
    longitude: 37.617,
    status: 'warning',
    activeIncidents: 1,
    lastUpdatedLabel: 'сейчас',
    summary: 'Фильтр вентиляции требует внимания',
  },
  {
    id: 'site-h02',
    name: 'Pine House',
    region: 'Ленинградская область',
    timezone: 'Europe/Moscow',
    latitude: 59.938,
    longitude: 30.315,
    status: 'major',
    activeIncidents: 1,
    lastUpdatedLabel: '1 мин назад',
    summary: 'Контур отопления второго этажа',
  },
  {
    id: 'site-h03',
    name: 'Lake House',
    region: 'Республика Карелия',
    timezone: 'Europe/Moscow',
    latitude: 61.784,
    longitude: 34.346,
    status: 'offline',
    activeIncidents: 1,
    lastUpdatedLabel: '42 мин назад',
    summary: 'Основной канал связи недоступен',
  },
  {
    id: 'site-h04',
    name: 'Garden House',
    region: 'Краснодарский край',
    timezone: 'Europe/Moscow',
    latitude: 45.036,
    longitude: 38.975,
    status: 'critical',
    activeIncidents: 1,
    lastUpdatedLabel: 'сейчас',
    summary: 'Протечка · вводной клапан закрыт',
  },
  {
    id: 'site-h05',
    name: 'Solar House',
    region: 'Свердловская область',
    timezone: 'Asia/Yekaterinburg',
    latitude: 56.838,
    longitude: 60.605,
    status: 'warning',
    activeIncidents: 0,
    lastUpdatedLabel: 'сейчас',
    summary: 'Зарядка EV ограничена балансировкой',
  },
  {
    id: 'site-h06',
    name: 'Family House',
    region: 'Республика Татарстан',
    timezone: 'Europe/Moscow',
    latitude: 55.796,
    longitude: 49.106,
    status: 'warning',
    activeIncidents: 1,
    lastUpdatedLabel: '2 мин назад',
    summary: 'Робот заблокирован в детской',
  },
  {
    id: 'site-h07',
    name: 'Smart Cottage',
    region: 'Новосибирская область',
    timezone: 'Asia/Novosibirsk',
    latitude: 55.008,
    longitude: 82.935,
    status: 'major',
    activeIncidents: 1,
    lastUpdatedLabel: '3 мин назад',
    summary: 'Мост датчиков недоступен',
  },
  {
    id: 'site-h08',
    name: 'Baltic House',
    region: 'Калининградская область',
    timezone: 'Europe/Kaliningrad',
    latitude: 54.71,
    longitude: 20.51,
    status: 'normal',
    activeIncidents: 0,
    lastUpdatedLabel: 'сейчас',
    summary: 'Все системы работают штатно',
  },
] as const;

export const northHouseRooms: readonly ResidentRoom[] = [
  { id: 'living', name: 'Гостиная', floor: 1, temperature: 22.4, lightOn: true, status: 'normal' },
  { id: 'kitchen', name: 'Кухня', floor: 1, temperature: 22.1, lightOn: true, status: 'normal' },
  { id: 'office', name: 'Кабинет', floor: 1, temperature: 21.7, lightOn: false, status: 'normal' },
  { id: 'garage', name: 'Гараж', floor: 1, temperature: 16.8, lightOn: false, status: 'warning' },
  { id: 'primary', name: 'Спальня', floor: 2, temperature: 21.2, lightOn: false, status: 'normal' },
  {
    id: 'child-a',
    name: 'Детская А',
    floor: 2,
    temperature: 22.6,
    lightOn: true,
    status: 'normal',
  },
  {
    id: 'child-b',
    name: 'Детская Б',
    floor: 2,
    temperature: 22.3,
    lightOn: false,
    status: 'normal',
  },
  { id: 'bath', name: 'Ванная', floor: 2, temperature: 23.5, lightOn: false, status: 'normal' },
] as const;

export const statusPriority: Record<OperationalStatus, number> = {
  critical: 0,
  major: 1,
  offline: 2,
  warning: 3,
  normal: 4,
};

export function sortSitesByAttention(sites: readonly ServiceSite[]): ServiceSite[] {
  return [...sites].sort(
    (left, right) => statusPriority[left.status] - statusPriority[right.status],
  );
}
