import React from "react"
import TextInput from "ink-text-input"
import { useInput } from "ink"

interface RenameInputProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly onSubmit: () => void
  readonly onCancel: () => void
}

export const RenameInput: React.FC<RenameInputProps> = ({ value, onChange, onSubmit, onCancel }) => {
  useInput((_, key) => {
    if (key.escape) {
      onCancel()
    }
  })

  return <TextInput value={value} onChange={onChange} onSubmit={onSubmit} focus />
}
