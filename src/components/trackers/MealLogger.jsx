import { useState, useEffect, useCallback } from 'react'
import { useMeals } from '../../hooks/useMeals'
import { formatXP } from '../../utils/formatters'
import { calcMealXP } from '../../utils/xpCalculator'
import { MEAL_XP } from '../../constants/xp'
import { Star, Loader2 } from 'lucide-react'

const MEAL_TYPES = ['breakfast', 'lunch', 'snack', 'dinner']
const SLOT_LABELS = { breakfast: 'B', lunch: 'L', dinner: 'D', snack: 'S' }

export default function MealLogger({ onClose, onLogged }) {
  const { logMeal, getTodaysMeals, getFavorites, saveFavorite, loading } = useMeals()
  const [meals, setMeals] = useState({})
  const [descriptions, setDescriptions] = useState({})
  const [lastSavedDescs, setLastSavedDescs] = useState({})
  const [saving, setSaving] = useState(null)
  const [favorites, setFavorites] = useState([])
  const [savedFav, setSavedFav] = useState(null)

  const loadFavorites = useCallback(async () => {
    try {
      const results = await Promise.all(MEAL_TYPES.map(t => getFavorites(t)))
      const all = results.flatMap((favs, i) =>
        favs.map(f => ({ ...f, meal_type: MEAL_TYPES[i] }))
      )
      all.sort((a, b) => (b.use_count || 0) - (a.use_count || 0))
      setFavorites(all.slice(0, 8))
    } catch {}
  }, [getFavorites])

  useEffect(() => {
    getTodaysMeals().then(data => {
      const map = {}
      const descMap = {}
      data.forEach(m => {
        map[m.meal_type] = m.is_clean
        descMap[m.meal_type] = m.description || ''
      })
      setMeals(map)
      setDescriptions(descMap)
      setLastSavedDescs(descMap)
    }).catch(() => {})

    loadFavorites()
  }, [getTodaysMeals, loadFavorites])

  async function handleToggle(type) {
    const currentClean = meals[type]
    const isClean = currentClean === undefined ? true : !currentClean
    setSaving(type)
    try {
      await logMeal({ meal_type: type, is_clean: isClean, description: descriptions[type] })
      setMeals(prev => ({ ...prev, [type]: isClean }))
      setLastSavedDescs(prev => ({ ...prev, [type]: descriptions[type] || '' }))
      onLogged?.()
    } catch (err) {
      console.error('Failed to log meal:', err)
    } finally {
      setSaving(null)
    }
  }

  async function handleDescriptionSave(type) {
    if (meals[type] === undefined) return
    if ((descriptions[type] || '') === (lastSavedDescs[type] || '')) return
    setSaving(type)
    try {
      await logMeal({ meal_type: type, is_clean: meals[type], description: descriptions[type] })
      setLastSavedDescs(prev => ({ ...prev, [type]: descriptions[type] || '' }))
    } catch (err) {
      console.error('Failed to update meal:', err)
    } finally {
      setSaving(null)
    }
  }

  async function handleSaveFavorite(type) {
    if (!descriptions[type]) return
    try {
      await saveFavorite({ meal_type: type, description: descriptions[type], is_clean: meals[type] ?? true })
      setSavedFav(type)
      setTimeout(() => setSavedFav(null), 1500)
      await loadFavorites()
    } catch {}
  }

  async function handleFavoriteTap(fav) {
    const type = fav.meal_type
    setSaving(type)
    try {
      await logMeal({ meal_type: type, is_clean: fav.is_clean, description: fav.description })
      await saveFavorite({ meal_type: type, description: fav.description, is_clean: fav.is_clean })
      setDescriptions(prev => ({ ...prev, [type]: fav.description }))
      setLastSavedDescs(prev => ({ ...prev, [type]: fav.description }))
      setMeals(prev => ({ ...prev, [type]: fav.is_clean }))
      onLogged?.()
      await loadFavorites()
    } catch (err) {
      console.error('Failed to log favorite:', err)
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="space-y-3">
      {favorites.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
          {favorites.map(fav => (
            <button
              key={`${fav.meal_type}-${fav.id}`}
              onClick={() => handleFavoriteTap(fav)}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-light text-xs"
            >
              <span className="text-[10px] font-bold text-primary">{SLOT_LABELS[fav.meal_type]}</span>
              <span className="text-text truncate max-w-[120px]">{fav.description}</span>
            </button>
          ))}
        </div>
      )}

      {MEAL_TYPES.map(type => {
        const isLogged = meals[type] !== undefined
        const isClean = meals[type] ?? true

        return (
          <div key={type} className="bg-bg rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-text capitalize">{type}</span>
              <div className="flex items-center gap-2">
                {saving === type && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
                <button
                  onClick={() => handleToggle(type)}
                  disabled={saving === type}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    !isLogged
                      ? 'bg-surface-light text-text-muted'
                      : isClean
                      ? 'bg-success/20 text-success'
                      : 'bg-accent/20 text-accent'
                  }`}
                >
                  {!isLogged ? 'Log' : isClean ? 'Clean' : 'Junk'}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={descriptions[type] || ''}
                onChange={e => setDescriptions(prev => ({ ...prev, [type]: e.target.value }))}
                onBlur={() => handleDescriptionSave(type)}
                placeholder="What did you eat?"
                maxLength={100}
                className="flex-1 px-2 py-1.5 rounded-lg bg-surface text-text text-xs border border-surface-light focus:border-primary focus:outline-none"
              />
              {descriptions[type] && isLogged && (
                <button
                  onClick={() => handleSaveFavorite(type)}
                  className={`p-1 transition-colors ${savedFav === type ? 'text-accent' : 'text-text-muted active:text-accent'}`}
                  title="Save as favorite"
                >
                  <Star className={`w-4 h-4 ${savedFav === type ? 'fill-current' : ''}`} />
                </button>
              )}
            </div>
          </div>
        )
      })}

      {Object.keys(meals).length > 0 && (
        <p className="text-sm font-semibold text-primary text-center mt-2">
          {formatXP(Object.values(meals).reduce((sum, isClean) => sum + calcMealXP(isClean), 0)
            + (Object.keys(meals).length >= 4 ? MEAL_XP.all_four_bonus : 0))}
          {Object.keys(meals).length >= 4 && <span className="text-xs font-normal text-text-muted ml-1">(incl. all-4 bonus)</span>}
        </p>
      )}

      <button
        onClick={onClose}
        className="w-full py-2.5 rounded-xl bg-primary text-white font-semibold mt-2"
      >
        Done
      </button>
    </div>
  )
}
