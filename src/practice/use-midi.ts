import { useEffect, useRef, useState } from 'react'

type Listener = (source: string, note: number, on: boolean, time: number) => void

export function useMidi(receive: Listener, release: () => void) {
  const [inputs, setInputs] = useState<MIDIInput[]>([])
  const [selected, setSelected] = useState('')
  const [status, setStatus] = useState<'idle' | 'connecting' | 'ready' | 'unsupported' | 'denied'>(
    'idle',
  )
  const access = useRef<MIDIAccess | null>(null)
  const input = useRef<MIDIInput | null>(null)
  const listener = useRef(receive)
  const clear = useRef(release)
  listener.current = receive
  clear.current = release

  function attach(port: MIDIInput | null) {
    if (input.current === port) return
    if (input.current) input.current.onmidimessage = null
    clear.current()
    input.current = port
    setSelected(port?.id ?? '')
    if (port)
      port.onmidimessage = (event) => {
        if (!event.data || event.data.length < 3) return
        const [command, note, velocity] = event.data
        const type = command & 0xf0
        if (type === 0x90 || type === 0x80)
          listener.current(
            `midi:${command & 0x0f}:${note}`,
            note,
            type === 0x90 && velocity > 0,
            event.timeStamp,
          )
      }
  }

  function refresh() {
    const ports = Array.from(access.current?.inputs.values() ?? []).filter(
      (port) => port.state === 'connected',
    )
    setInputs(ports)
    attach(ports.find((port) => port.id === input.current?.id) ?? ports[0] ?? null)
  }

  async function connect() {
    if (!navigator.requestMIDIAccess) {
      setStatus('unsupported')
      return
    }
    setStatus('connecting')
    try {
      access.current = await navigator.requestMIDIAccess()
      access.current.onstatechange = refresh
      refresh()
      setStatus('ready')
    } catch {
      setStatus('denied')
    }
  }

  useEffect(
    () => () => {
      if (access.current) access.current.onstatechange = null
      if (input.current) input.current.onmidimessage = null
    },
    [],
  )

  return {
    connect,
    inputs,
    selected,
    status,
    select: (id: string) => attach(inputs.find((port) => port.id === id) ?? null),
  }
}
