import { useCallback, useRef, useState, type CSSProperties } from 'react'

type Piece = {
  id: number
  dx: number
  dy: number
  rot: number
  size: number
  delay: number
  color: string
  round: boolean
}

export type Burst = {
  id: number
  x: number
  y: number
  pieces: Piece[]
}

const COLORS = ['#ff7a59', '#ffc145', '#3ddc97', '#6c8cff', '#b980f0', '#ff6fae']

export function useConfetti() {
  const [bursts, setBursts] = useState<Burst[]>([])
  const nextId = useRef(1)

  const fire = useCallback((x: number, y: number) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const id = nextId.current++

    const pieces: Piece[] = Array.from({ length: 28 }, (_, index) => {
      const angle = Math.random() * Math.PI * 2
      const distance = 60 + Math.random() * 100

      return {
        id: index,
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 40,
        rot: (Math.random() - 0.5) * 720,
        size: 6 + Math.random() * 7,
        delay: Math.random() * 90,
        color: COLORS[index % COLORS.length],
        round: Math.random() < 0.3,
      }
    })

    setBursts(prev => [...prev, { id, x, y, pieces }])

    window.setTimeout(() => {
      setBursts(prev => prev.filter(burst => burst.id !== id))
    }, 1500)
  }, [])

  return { bursts, fire }
}

export function ConfettiLayer({ bursts }: { bursts: Burst[] }) {
  return (
    <div className="confetti-layer" aria-hidden="true">
      {bursts.map(burst => (
        <div
          key={burst.id}
          className="confetti-burst"
          style={{ left: burst.x, top: burst.y }}
        >
          {burst.pieces.map(piece => (
            <i
              key={piece.id}
              className={`confetti-piece ${piece.round ? 'round' : ''}`}
              style={
                {
                  width: piece.size,
                  height: piece.size * (piece.round ? 1 : 0.55),
                  background: piece.color,
                  '--dx': `${piece.dx}px`,
                  '--dy': `${piece.dy}px`,
                  '--rot': `${piece.rot}deg`,
                  '--delay': `${piece.delay}ms`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ))}
    </div>
  )
}