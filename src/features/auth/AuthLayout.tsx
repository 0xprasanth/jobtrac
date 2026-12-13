import type { ReactNode } from 'react'
import { Check, FileText, MessagesSquare } from 'lucide-react'

// Offset copies of a curve form a fine-lined ribbon without an image or chart dependency.
const ribbons = [
  {
    color: '#abebc8',
    count: 22,
    path: 'M-5 216 C112 216 110 88 210 88 S311 238 410 238 S534 82 645 82',
  },
  {
    color: '#5cc0a5',
    count: 15,
    path: 'M-5 294 C110 294 118 166 210 166 S336 315 410 315 S548 195 645 195',
  },
  {
    color: '#f9ce83',
    count: 12,
    path: 'M-5 350 C90 350 123 405 210 405 S326 190 410 190 S523 325 645 325',
  },
  {
    color: '#bfb9f3',
    count: 19,
    path: 'M-5 398 C126 398 100 452 210 452 S302 366 410 366 S513 494 645 494',
  },
]

function FlowArtwork() {
  return (
    <svg aria-hidden="true" className="w-full" viewBox="0 0 640 620" fill="none">
      {ribbons.map(({ color, count, path }) => (
        <g key={color} stroke={color} className="flow-lines">
          {Array.from({ length: count }, (_, index) => (
            <path key={index} d={path} transform={`translate(0 ${index * 3.5})`} />
          ))}
        </g>
      ))}
      <g stroke="#103b35" strokeWidth="7">
        <rect x="202" y="75" width="16" height="158" rx="8" fill="#abebc8" />
        <rect x="202" y="392" width="16" height="139" rx="8" fill="#bfb9f3" />
        <rect x="402" y="178" width="16" height="266" rx="8" fill="#f9ce83" />
      </g>
      {[
        { x: 95, y: 217, Icon: FileText, color: '#abebc8' },
        { x: 310, y: 330, Icon: MessagesSquare, color: '#f9ce83' },
        { x: 545, y: 476, Icon: Check, color: '#c7c3fb' },
      ].map(({ x, y, Icon, color }) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="37" fill="#103b35" />
          <circle r="30" fill={color} />
          <Icon x={-14} y={-14} size={28} strokeWidth={1.8} color="#103b35" />
        </g>
      ))}
    </svg>
  )
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh grid-rows-[auto_1fr] md:grid-cols-[48%_1fr] md:grid-rows-1">
      <div className="flow-panel">
        <div className="absolute left-6 z-10 flex items-center gap-3 text-xl font-semibold tracking-tight text-white md:top-11 md:left-[8%]">
          <svg
            aria-hidden="true"
            width="34"
            height="32"
            viewBox="0 0 34 32"
            fill="none"
            strokeWidth="6"
          >
            <path d="M1 8C19 8 15 3 33 3" stroke="#abebc8" />
            <path d="M1 16H33" stroke="#f9ce83" />
            <path d="M1 24C19 24 15 29 33 29" stroke="#bfb9f3" />
          </svg>
          ARP-JT
        </div>
        <div className="flow-art absolute right-0 w-[52%] max-w-52 md:mt-10 md:w-full md:max-w-none">
          <FlowArtwork />
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-8 md:px-10">
        <div className="auth-content w-full max-w-[380px]">{children}</div>
      </div>
    </main>
  )
}
