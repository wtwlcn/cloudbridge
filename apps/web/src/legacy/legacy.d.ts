declare module '@/legacy/modules/structure.js' {
  import type { LegacyModule } from './legacy-host';
  const mod: LegacyModule;
  export default mod;
}
declare module '@/legacy/modules/forces.js' {
  import type { LegacyModule } from './legacy-host';
  const mod: LegacyModule;
  export default mod;
}
declare module '@/legacy/modules/cockpit.js' {
  import type { LegacyModule } from './legacy-host';
  const mod: LegacyModule;
  export default mod;
}
declare module '@/legacy/data/parts.js' {
  export function setPartsLocale(locale: 'zh-CN' | 'zh-TW'): void;
}
