import { inputStyle, labelStyle } from "./ObservationForm"

type CoordinateInputType = {
  label: string
  id: string
  value?: number
  min: number
  max: number
  onChange: (value: number | undefined) => void
}

export default function CoordinateInput({
  label,
  id,
  value,
  min,
  max,
  onChange,
}: CoordinateInputType) {
  return (
    <div>
      <label className={labelStyle} htmlFor={id}>{label}</label>
      <input
        id={id}
        className={inputStyle}
        type="number"
        step="any"
        min={min}
        max={max}
        placeholder={`Enter ${label.toLowerCase()}`}
        value={value ?? ""}
        onChange={(event) => {
          const input = event.target.value

          onChange(input === "" ? undefined : Number(input))
        }}
      />
    </div>
  )
}