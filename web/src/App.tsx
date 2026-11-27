import { HostApp } from './host/HostApp';
import { Start } from './Start';
import { usePath } from './ui/common';
import { ZegarApp } from './zegar/ZegarApp';

export function App() {
  const path = usePath().replace(/\/+$/, '') || '/';
  if (path === '/host') return <HostApp />;
  if (path === '/zegar') return <ZegarApp />;
  return <Start />;
}
