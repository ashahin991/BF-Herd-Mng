import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CloudOff,
  Database,
  Download,
  HardDrive,
  Info,
  Sparkles,
  Tags,
  Trash2,
  Upload,
} from 'lucide-react'
import { clearAllData } from '../db/db'
import { seedDemoData } from '../db/seed'
import { createBackup, downloadText, restoreBackup, stamp } from '../utils/backup'
import { loadSettings, useSettings } from '../settings'
import { COMMON_CURRENCIES } from '../constants'
import PageHeader from '../components/PageHeader'
import Field from '../components/Field'
import SubCategoryManager from '../components/SubCategoryManager'

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`
}

interface Feedback {
  tone: 'success' | 'error'
  text: string
}

export default function SettingsPage() {
  const { settings, update, replace } = useSettings()
  const [farmName, setFarmName] = useState(settings.farmName)
  const [currency, setCurrency] = useState(settings.currency)
  const [milkUnit, setMilkUnit] = useState(settings.milkUnit)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [storage, setStorage] = useState<{ used: number; quota: number } | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) => {
          if (active) setStorage({ used: estimate.usage ?? 0, quota: estimate.quota ?? 0 })
        })
        .catch(() => {
          // Storage estimates are not available in every browser.
        })
    }
    return () => {
      active = false
    }
  }, [feedback])

  const saveSettings = (event: FormEvent) => {
    event.preventDefault()
    const name = farmName.trim() || 'My Dairy Farm'
    const code = currency.trim().toUpperCase() || 'USD'
    const unit = milkUnit.trim() || 'L'
    update({ farmName: name, currency: code, milkUnit: unit })
    setFarmName(name)
    setCurrency(code)
    setMilkUnit(unit)
    setFeedback({ tone: 'success', text: 'Farm settings saved.' })
  }

  const exportBackup = async () => {
    try {
      const backup = await createBackup()
      downloadText(
        `herdbook-backup-${stamp()}.json`,
        JSON.stringify(backup, null, 2),
        'application/json',
      )
      setFeedback({
        tone: 'success',
        text: 'Backup downloaded. Keep a copy somewhere safe, such as cloud storage or a USB drive.',
      })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not create the backup.',
      })
    }
  }

  const importBackup = async (file?: File) => {
    if (!file) return
    const confirmed = window.confirm(
      'Restoring a backup replaces ALL current animals and records. Continue?',
    )
    if (!confirmed) {
      if (importRef.current) importRef.current.value = ''
      return
    }
    try {
      const text = await file.text()
      const counts = await restoreBackup(text)
      const restored = loadSettings()
      replace(restored)
      setFarmName(restored.farmName)
      setCurrency(restored.currency)
      setMilkUnit(restored.milkUnit)
      setFeedback({
        tone: 'success',
        text: `Backup restored: ${counts.animals} animals, ${counts.milk} milk, ${counts.health} health, ${counts.breeding} breeding, ${counts.weights} weight, ${counts.feed} feed and ${counts.expenses} expense records.`,
      })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not restore the backup.',
      })
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  const loadDemo = async () => {
    const confirmed = window.confirm(
      'Load the sample herd? This replaces all current animals and records but keeps your farm settings.',
    )
    if (!confirmed) return
    try {
      await seedDemoData()
      setFeedback({
        tone: 'success',
        text: 'Sample herd loaded. Explore the dashboard, animals and reports.',
      })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not load the sample herd.',
      })
    }
  }

  const clearData = async () => {
    const answer = window.prompt(
      'This permanently deletes ALL animals and records. Type DELETE to continue.',
    )
    if (answer !== 'DELETE') return
    try {
      await clearAllData()
      setFeedback({ tone: 'success', text: 'All herd data has been deleted.' })
    } catch (error) {
      setFeedback({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not clear the data.',
      })
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Settings"
        subtitle="Farm details, backups and data management"
      />

      {feedback && (
        <div className={`notice notice-${feedback.tone}`}>{feedback.text}</div>
      )}

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Farm settings</h2>
              <p>Shown across the app and used for money formatting</p>
            </div>
          </div>
          <form className="form" onSubmit={saveSettings}>
            <div className="form-body">
              <div className="form-grid">
                <Field label="Farm name" htmlFor="settings-farm" className="span-2">
                  <input
                    id="settings-farm"
                    className="input"
                    value={farmName}
                    onChange={(event) => setFarmName(event.target.value)}
                    placeholder="e.g. Green Valley Dairy"
                  />
                </Field>
                <Field label="Currency" htmlFor="settings-currency" hint="Three-letter code, e.g. USD or EGP.">
                  <input
                    id="settings-currency"
                    className="input"
                    list="currency-list"
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value)}
                    placeholder="USD"
                  />
                  <datalist id="currency-list">
                    {COMMON_CURRENCIES.map((code) => (
                      <option key={code} value={code} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Milk unit" htmlFor="settings-unit" hint="Usually litres or kg.">
                  <input
                    id="settings-unit"
                    className="input"
                    value={milkUnit}
                    onChange={(event) => setMilkUnit(event.target.value)}
                    placeholder="L"
                  />
                </Field>
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                Save settings
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Storage</h2>
              <p>All data is kept on this device</p>
            </div>
            <HardDrive size={20} />
          </div>
          <div className="detail-list">
            <div>
              <dt>Data used</dt>
              <dd>{storage ? formatBytes(storage.used) : 'Checking…'}</dd>
            </div>
            <div>
              <dt>Available space</dt>
              <dd>{storage && storage.quota ? formatBytes(storage.quota) : '—'}</dd>
            </div>
            <div>
              <dt>Storage engine</dt>
              <dd>Browser database (IndexedDB)</dd>
            </div>
            <div>
              <dt>Internet required</dt>
              <dd>No</dd>
            </div>
          </div>
          <div className="inline-note">
            <CloudOff size={16} />
            <span>
              HerdBook works fully offline. Clearing your browser's site data will erase the
              database, so keep regular backups.
            </span>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Animal sub-categories</h2>
            <p>Groups offered when adding or editing animals</p>
          </div>
          <Tags size={20} />
        </div>
        <p className="section-text">
          Use sub-categories for finer grouping than the main category, for example “Milking”,
          “Dry” or “Growing”. Renaming one updates every animal that uses it.
        </p>
        <SubCategoryManager />
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Backup & restore</h2>
            <p>Move your data to another device or keep a safe copy</p>
          </div>
          <Database size={20} />
        </div>
        <p className="section-text">
          A backup is a single JSON file containing every animal and record. Restoring a backup
          replaces everything currently in the app. Export a backup regularly, especially before
          clearing browser data or changing devices.
        </p>
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={exportBackup}>
            <Download size={16} /> Export backup
          </button>
          <label className="btn btn-ghost file-btn">
            <Upload size={16} /> Import backup
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => importBackup(event.target.files?.[0])}
            />
          </label>
          <button type="button" className="btn btn-ghost" onClick={loadDemo}>
            <Sparkles size={16} /> Load sample herd
          </button>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>About HerdBook</h2>
            <p>Version 0.1.0</p>
          </div>
          <Info size={20} />
        </div>
        <div className="about-grid">
          <div>
            <h3>Built to grow with you</h3>
            <p>
              HerdBook is a single-page application built with React, TypeScript and IndexedDB.
              The code is organised by feature so new modules, fields and reports can be added
              later without rewriting the app.
            </p>
          </div>
          <div>
            <h3>Install on your phone</h3>
            <p>
              Open the app in Chrome or Edge and choose <strong>Install app</strong> from the
              address bar or menu. On iPhone or iPad, use <strong>Share → Add to Home Screen</strong>.
              It then opens full-screen and works offline.
            </p>
          </div>
        </div>
      </section>

      <section className="card danger-zone">
        <div className="card-head">
          <div>
            <h2>Danger zone</h2>
            <p>These actions cannot be undone</p>
          </div>
          <Trash2 size={20} />
        </div>
        <div className="danger-row">
          <div>
            <h3>Delete all herd data</h3>
            <p>
              Permanently removes every animal, milk, health, breeding, weight, feed and expense
              record. Farm settings are kept. Export a backup first.
            </p>
          </div>
          <button type="button" className="btn btn-danger" onClick={clearData}>
            <Trash2 size={16} /> Clear all data
          </button>
        </div>
      </section>
    </div>
  )
}
