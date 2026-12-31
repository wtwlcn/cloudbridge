export interface LegacyModule {
  id: string;
  title: string;
  render(container: HTMLElement): void;
  destroy?(): void;
}
