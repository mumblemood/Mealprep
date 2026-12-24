import { useLiveQuery } from 'dexie-react-hooks'
import { Leaf } from 'lucide-react'
import { getPersonName, setMyDiet } from '../../db'
import { DietToggle } from '../builder/DietToggle'
import { SettingsCard } from './SettingsCard'
import { useMyDiet } from './useMyDiet'

/** Persönlicher Vorfilter: welche Rezepte und Bausteine die App zur Auswahl zeigt. */
export function DietCard() {
  const diet = useMyDiet()
  const name = useLiveQuery(() => getPersonName(), [])
  if (diet === undefined) return null
  return (
    <SettingsCard title="Was soll die App dir zeigen?" icon={<Leaf className="size-5" aria-hidden />}>
      <DietToggle value={diet} onChange={(d) => void setMyDiet(d)} />
      <p className="text-sm text-stone-500">
        Filtert Rezepte, Bauküche, Rezeptbuch und die Rezeptauswahl im Planer vor. Dort kannst du den Filter jederzeit abwählen. „Vegetarisch“ zeigt auch Veganes und blendet Gerichte mit Fleisch oder Fisch aus, auch wenn nur das Original welches enthielt.
      </p>
      <p className="text-sm text-stone-500">
        {name ? `Gilt nur für ${name}, auf allen Geräten mit diesem Namen.` : 'Gilt nur auf diesem Gerät.'} Wochenplan und Einkaufsliste zeigen weiter alles, was ihr im Haushalt plant.
      </p>
    </SettingsCard>
  )
}
