import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, LockKeyhole, Plus, Trash2, Archive } from 'lucide-react'
import type { ActivityCategory, FieldDefinition } from '../types/observation'
import { getCategories } from '../helper/observationsApi'
import { deviceCategories, saveCategory } from '../helper/categories'
import { errorMessage } from '../helper/api'
import { inputStyle, labelStyle } from '../components/ObservationForm'
import { useAuth } from '../auth/AuthContext'
import { seesEveryone } from '../helper/sync'

const button = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#9fb09c] px-4 py-2 font-semibold text-[#304e34] transition hover:bg-[#e5ebe1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-wait disabled:opacity-50'
const types: { value: FieldDefinition['type']; label: string }[] = [
  { value: 'text', label: 'Text' }, { value: 'number', label: 'Number / tally' },
  { value: 'boolean', label: 'Yes / no' }, { value: 'select', label: 'Dropdown' },
  { value: 'date', label: 'Date' }, { value: 'time', label: 'Time' }, { value: 'photo', label: 'Photo' },
]

export default function CategoryEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [original, setOriginal] = useState<ActivityCategory>()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [fields, setFields] = useState<FieldDefinition[]>([])
  const [template, setTemplate] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)
  const { user } = useAuth();

  

  useEffect(() => {
    let active = true
    getCategories().then((items) => {
      if (!active) return
      setCategories(items)
      if (id) {
        const selected = items.find((item) => item.id === id)
        if (!selected) {
          throw new Error('This category could not be found on this device.')
        }

        // Set the form to the selected category version
        setOriginal(selected)
        setName(selected.name)
        setDescription(selected.description ?? '')
        setFields(structuredClone(selected.fields))
      }
    }).catch((err) => { if (active) setError(errorMessage(err)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  function update(key: string, changes: Partial<FieldDefinition>) {
    setFields((current) => current.map((field) => field.key === key ? { ...field, ...changes } : field))
  }

  // Save the category and return to the observation page with a notification of changes
  async function save(archived = false) {
    if (lock.current) return
    setError('')
    if (!name.trim()) { 
      setError('Enter a category name.') 
      return 
  }
    if (fields.some((field) => !field.label.trim() || (field.type === 'select' && !field.options?.length))) {
      setError('Give every field a label and add at least one option to each dropdown.'); return
    }
    lock.current = true; setSaving(true)
    try {
      // Ensure names are unique
      const all = [...categories, ...await deviceCategories()]
      if (all.some((item) => item.id !== original?.id && item.name.trim().toLowerCase() === name.trim().toLowerCase())) {
        throw new Error('A category with this name already exists. Choose a unique name.')
      }

      // Save the category to the device and server
      const saved = await saveCategory({
        id: original?.id ?? crypto.randomUUID(), categoryVersionId: crypto.randomUUID(),
        name: name.trim(), description: description.trim() || null, fields: fields.map((field) => 
          ({ ...field, 
            label: field.label.trim(), 
            ...(field.type === 'select' && { options: field.options?.filter(
              (option) => option.label.trim()).map((option) => (
                { ...option, label: option.label.trim() })) 
              })     
          })
      ),
        isBuiltIn: original?.isBuiltIn ?? false, version: (original?.version ?? 0) + 1,
        ...(original && { baseVersion: original.version }), isArchived: archived,
      })
      // Go back to the observation page
      navigate('/new-observation', { 
        state: { notice: saved.pending ? 'Category saved on this device. Upload pending.' : archived ? 'Category archived. Existing records are kept.' : 'Category saved successfully.' } 
      })
    } catch (err) { 
      setError(errorMessage(err)) 
    }
    finally { 
      lock.current = false; setSaving(false) 
    }
  }
  if (!seesEveryone(user)) {
    return <section className="mx-auto max-w-4xl space-y-6 px-5 py-7 pb-12 sm:px-10">
      <Link to="/new-observation" className="inline-flex items-center gap-2 font-semibold text-[#304e34] hover:underline"><ArrowLeft size={20} /> Back to activities</Link>
        <p className="text-xl font-semibold text-[#304e34] sm:text-xl">Only administrators and supervisors can create or edit activity categories.</p>
    </section>
  }

    
  return <section className="mx-auto max-w-4xl space-y-6 px-5 py-7 pb-12 sm:px-10">
    <Link to="/new-observation" className="inline-flex items-center gap-2 font-semibold text-[#304e34] hover:underline"><ArrowLeft size={20} /> Back to activities</Link>
    <div>
      <h1 className="text-3xl font-semibold text-[#304e34] sm:text-4xl">{id ? 'Edit category' : 'Create category'}</h1>
      <p className="mt-2 text-[#52634f]">Build a form for the activity your team needs to record.</p>
    </div>
    
    {error && <p role="alert" className="rounded-xl bg-[#fbeceb] p-4 text-[#7a2620]">{error}</p>}

    {loading ? <p role="status">Loading templates…</p> : (!id || original) && <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); void save() }}>
      
      <div className="space-y-4 rounded-2xl border border-[#dfe4dc] bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-[#304e34]">Category details</h2>
        
        <div>
          <label htmlFor="category-name" className={labelStyle}>Category name 
            <span className="text-[#7a2620]">*</span>
          </label>
          <input id="category-name" required maxLength={200} className={inputStyle} placeholder="e.g. Water quality check" value={name} onChange={(event) => setName(event.target.value)} />
        </div>

        <div>
          <label htmlFor="category-description" className={labelStyle}>Description (optional)</label>
          <textarea id="category-description" maxLength={2000} className={`${inputStyle} h-auto`} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        
        {!id && <div>
          <label htmlFor="category-template" className={labelStyle}>Starting template</label>
          <select id="category-template" className={inputStyle} value={template} onChange={(event) => {
            setTemplate(event.target.value)
            setFields(structuredClone(categories.find((item) => item.id === event.target.value)?.fields ?? []))}}>
              <option value="">Blank base template</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <p className="mt-2 text-sm text-[#52634f]">Choosing a template replaces the fields below. The original category stays unchanged.</p>
        </div>}

      </div>

      <div className="rounded-2xl border border-[#dfe4dc] bg-[#f0f2ef] p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-[#304e34]">Included in every observation</h2>
        <p className="mt-1 text-sm text-[#52634f]">These core fields are required and cannot be removed.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">{['Date', 'Staff present', 'Location'].map((label) => <li key={label} className="flex items-center gap-2 rounded-xl border border-[#dfe4dc] bg-white p-3 text-sm font-semibold text-[#304e34]"><LockKeyhole size={16} aria-hidden="true" />{label}</li>)}</ul>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-[#304e34]">Activity fields 
          <span className="text-sm font-normal text-[#52634f]">({fields.length})</span>
        </h2>

        {fields.length === 0 && 
          <p className="rounded-2xl border-2 border-dashed border-[#9fb09c] p-6 text-center text-[#52634f]">Start with the core fields, or add details specific to this activity.</p>
        }
        
        {fields.map((field, index) => <fieldset key={field.key} className="space-y-4 rounded-2xl border border-[#dfe4dc] bg-white p-5">
          <legend className="px-2 text-sm font-semibold text-[#304e34]">Field {index + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`label-${field.key}`} className={labelStyle}>Field label</label>
              <input id={`label-${field.key}`} className={inputStyle} required maxLength={200} value={field.label} onChange={(event) => update(field.key, { label: event.target.value })} />
            </div>

            <div>
              <label htmlFor={`type-${field.key}`} className={labelStyle}>Field type</label>
              <select id={`type-${field.key}`} className={inputStyle} value={field.type} onChange={(event) => update(field.key, { type: event.target.value as FieldDefinition['type'] })}>
                {!types.some((type) => type.value === field.type) && <option value={field.type}>{field.type === 'group' ? 'Template field group' : 'Species'}</option>}
                {types.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
            </div>
          </div>

          {field.type === 'select' && 
          <div>
            <label htmlFor={`options-${field.key}`} className={labelStyle}>Dropdown options (one per line)</label>
            <textarea 
              id={`options-${field.key}`} 
              className={`${inputStyle} h-auto`} 
              rows={3} 
              required value={(field.options ?? []).map((option) => option.label).join('\n')} 
              onChange={(event) => update(field.key, 
                { options: event.target.value.split('\n').map((label, i) => (
                  { label, value: field.options?.[i]?.value ?? `option-${crypto.randomUUID()}` })) })} 
            />
          </div>}

          {field.type === 'group' && 
          <p className="text-sm text-[#52634f]">Includes {field.fields?.map((item) => item.label).join(', ')}. Nested fields are copied from the template.</p>
          }

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-[#304e34]">
              <input 
                type="checkbox" 
                className="size-4 accent-[#304e34]" 
                checked={!!field.required} 
                onChange={(event) => update(field.key, { required: event.target.checked })} /> Required field
            </label>

            <button 
              type="button" 
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#7a2620] hover:bg-[#fbeceb]" 
              aria-label={`Remove field ${index + 1}`} 
              onClick={() => setFields((items) => items.filter(
                (item) => item.key !== field.key))}><Trash2 size={16} /> Remove
            </button>
          </div>

        </fieldset>)}
        <button 
          type="button" 
          className={button} 
          onClick={() => setFields((items) => [...items, { 
            key: `field_${crypto.randomUUID()}`, 
            label: '', 
            type: 'text', 
            required: false }])}><Plus size={18} /> Add field
        </button>
      </div>
      <p className="text-sm text-[#52634f]">Saved observations keep the form version they were created with. Category changes apply to new entries.</p>
      <div className="flex flex-wrap gap-3 border-t border-[#dfe4dc] pt-5">
        <button disabled={saving} type="submit" className={`${button} border-transparent bg-[#304e34] text-white hover:bg-[#243e28]`}>{saving ? 'Saving…' : 'Save category'}</button>
        <Link to="/new-observation" className={button}>Cancel</Link>
        {original && 
          <button 
            type="button" 
            disabled={saving} 
            className={`${button} sm:ml-auto`} 
            onClick={() => void save(true)}><Archive size={18} /> Archive category</button>}
      </div>
    </form>}

  </section>
}
