import { Eye, EyeOff } from 'lucide-react'

type Props = {
  shown: boolean
  onToggle: () => void
}

export default function ShowPasswordButton({ shown, onToggle }: Props) {
  return (
    <button
      className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-transparent p-1 text-base font-semibold text-[#5d7561] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a]"
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      aria-label={shown ? 'Hide password' : 'Show password'}
    >
      {shown ? <EyeOff size={24} strokeWidth={1.8} /> : <Eye size={24} strokeWidth={1.8} />}
      <span className="max-[600px]:hidden">{shown ? 'Hide' : 'Show'}</span>
    </button>
  )
}
