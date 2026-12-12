import { EcouteSons } from './ui/EcouteSons';
import { useState } from 'react';
import { Ecran } from './ui/Ecran';
import { stockageNavigateur } from './ui/sauvegarde';

export function App() {
  const [stockage] = useState(stockageNavigateur);
  if (new URLSearchParams(location.search).has('sons')) return <EcouteSons />;
  return <Ecran stockage={stockage} />;
}
