import { useState } from 'react'
import { Blocks, Pencil } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { blockDraftFromRecipe, blockForRecipe } from '../../lib/customBlocks'
import { navigate } from '../../lib/useHashRoute'
import { SLOT_LABELS, type BuildingBlock, type Recipe } from '../../types'
import { DEFAULT_PICKS } from '../../seed/modules'
import { encodeCombo } from '../../lib/comboShare'
import { useDefaultServings } from '../settings/useDefaultServings'
import { BlockArt } from './blockArt'
import { BlockEditor, type BlockEditorValue } from './BlockEditor'
import { useBlockCatalog, useCustomBlocks } from './useBlockCatalog'
import { useBlockRecipes } from './useBlockRecipes'

/**
 * Marker im Rezept: „Als Baustein in der Bauküche“. Markieren legt einen eigenen
 * Baustein an, der auf das Rezept verweist; Entfernen löscht ihn wieder.
 */
export function RecipeBlockMarker({ recipe }: { recipe: Recipe }) {
  const custom = useCustomBlocks()
  const catalog = useBlockCatalog()
  const blockRecipes = useBlockRecipes()
  const defaultServings = useDefaultServings()
  const [editing, setEditing] = useState<BlockEditorValue | null>(null)
  if (custom === undefined) return null

  const own = blockForRecipe(custom, recipe.id)
  // Auch Bausteine des Grund-Katalogs können auf dieses Rezept zeigen (z. B. Chimichurri).
  const builtIn = own ? undefined : catalog.find((b) => blockRecipes.get(b.id) === recipe.id)
  const block = own ?? builtIn
  // Teller aus der Startkombi mit diesem Baustein im passenden Slot
  const tryOut = (b: BuildingBlock) =>
    navigate('build', 'c', encodeCombo({ picks: { ...DEFAULT_PICKS, [b.slot]: b.id }, servings: defaultServings ?? 2, spice: 1, focus: 'balanced' }))

  return (
    <section aria-label="Bauküche" className="rounded-2xl bg-citrus-50 p-3 text-sm text-olive">
      {block ? (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <BlockArt block={block} className="size-12 shrink-0" />
            <p className="min-w-0 flex-1">
              <span className="block font-semibold">In der Bauküche als {SLOT_LABELS[block.slot]}</span>
              <span className="block text-olive-700">{builtIn ? 'Gehört zum Grund-Baukasten.' : 'Als eigener Baustein markiert.'}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => tryOut(block)}>
              <Blocks className="size-4" aria-hidden /> Im Baukasten ausprobieren
            </Button>
            {own && (
              <Button variant="ghost" onClick={() => setEditing(own)}>
                <Pencil className="size-4" aria-hidden /> Anpassen
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2">
            <Blocks className="size-5 shrink-0" aria-hidden />
            Als Baustein in der Bauküche verwenden
          </p>
          <Button variant="secondary" onClick={() => setEditing(blockDraftFromRecipe(recipe))}>
            Als Baustein markieren
          </Button>
        </div>
      )}
      {editing && <BlockEditor initial={editing} title={editing.id ? 'Baustein anpassen' : 'Als Baustein markieren'} onClose={() => setEditing(null)} />}
    </section>
  )
}
