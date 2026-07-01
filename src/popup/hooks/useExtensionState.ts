import { useEffect, useState } from 'react'

import { DEFAULT_EXTENSION_STATE } from '../../shared/constants'
import { syncRuntimeExtensionState } from '../../shared/storage'
import type { ExtensionState } from '../../shared/types'

type StorageChangeMap = { [key: string]: { newValue?: unknown } }

export function useExtensionState() {
  const [state, setState] = useState<ExtensionState>(DEFAULT_EXTENSION_STATE)

  useEffect(() => {
    if (typeof chrome === 'undefined') {
      return
    }

    const hydrateState = async () => {
      const nextState = await syncRuntimeExtensionState()
      setState(nextState)
    }

    const handleStorageChange = (changes: StorageChangeMap, areaName: string) => {
      if (areaName !== 'local') {
        return
      }

      setState((currentState) => {
        const nextState = { ...currentState }

        for (const [key, value] of Object.entries(changes)) {
          ;(nextState as { [key: string]: unknown })[key] = value.newValue
        }

        return nextState
      })
    }

    void hydrateState()
    chrome.storage.onChanged.addListener(handleStorageChange)

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange)
    }
  }, [])

  return {
    state,
  }
}
