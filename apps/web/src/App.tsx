import { useState } from 'react';
import { Ecran } from './ui/Ecran';
import { stockageNavigateur } from './ui/sauvegarde';

export function App() {
  const [stockage] = useState(stockageNavigateur);
  return <Ecran stockage={stockage} />;
}
