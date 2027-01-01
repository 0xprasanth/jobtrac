import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { sankey, sankeyLinkHorizontal } from 'd3-sankey'
import type { FlowGraph, FlowNode, FlowLink } from './flows'
import { percent, type Group } from './metrics'

const palette = [
  'var(--flow-navy)',
  'var(--status-orange)',
  'var(--status-amber)',
  'var(--status-blue)',
  'var(--flow-copper)',
  'var(--status-grey)',
  'var(--flow-ochre)',
  'var(--flow-grey)',
]
type Ribbon = Omit<FlowLink, 'source' | 'target'>
const path = sankeyLinkHorizontal<FlowNode, Ribbon>()

export function FlowChart({
  graph,
  progression = false,
  titles,
  total,
  inspect,
}: {
  progression?: boolean
  graph: FlowGraph
  titles: string[]
  total: number
  inspect: (selection: Group) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [space, measure] = useState(800)
  const [hover, highlight] = useState<number>()
  const prefix = useId()
  useEffect(() => {
    const element = container.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) =>
      measure(Math.floor(entries[0]!.contentRect.width)),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const width = Math.max(space, 248 * (titles.length - 1))
  const largest = Math.max(...titles.map((_, i) => graph.nodes.filter((n) => n.layer === i).length))
  const height = Math.max(180, largest * 54)
  const gutter = width >= 740 && width / titles.length >= 285 ? 158 : 6
  const layout = useMemo(() => {
    // D3 mutates its input. Keep the aggregated nodes and links immutable.
    return (
      sankey<FlowNode, Ribbon>()
        .nodeId((n) => n.id)
        // Keep terminal statuses at their recorded step even on short paths.
        .nodeAlign((node) => node.layer)
        .nodeWidth(10)
        .nodePadding(24)
        .extent([
          [gutter, 12],
          [width - gutter, height - 12],
        ])({
        nodes: graph.nodes.map((n) => ({ ...n, fixedValue: n.count })),
        links: graph.links.map((l) => ({ ...l })),
      })
    )
  }, [graph, gutter, height, width])
  const describe = (link: Ribbon) => {
    const base = link.sourceCount ?? total
    const prefix = progression ? titles[link.layer] + ' · ' : ''
    return (
      prefix +
      link.label +
      ' · ' +
      link.value +
      ' of ' +
      base +
      ' (' +
      percent(link.value, base) +
      ')'
    )
  }
  const open = (link: Ribbon) =>
    inspect({
      title: progression
        ? titles[link.layer] +
          ' · ' +
          link.label +
          ' · ' +
          percent(link.value, link.sourceCount ?? total)
        : link.label + ' · ' + percent(link.value, total),
      rows: link.rows,
    })
  const active = hover === undefined ? undefined : layout.links[hover]
  return (
    <>
      {width > space && (
        <p className="mt-3 text-xs text-muted-foreground">
          Scroll the chart sideways to see all {progression ? 'steps' : 'axes'}.
        </p>
      )}
      <div className="mt-4 overflow-x-auto" ref={container}>
        <svg
          role="group"
          aria-label="Sankey diagram"
          className="block"
          width={width}
          height={height + (progression ? 24 : 0)}
          viewBox={
            '0 ' + (progression ? -24 : 0) + ' ' + width + ' ' + (height + (progression ? 24 : 0))
          }
        >
          {progression &&
            titles.map((title, i) => (
              <text
                key={i}
                x={gutter + 5 + (i * (width - gutter * 2 - 10)) / (titles.length - 1)}
                y={-6}
                textAnchor={i === 0 ? 'start' : i === titles.length - 1 ? 'end' : 'middle'}
                className="fill-muted-foreground text-xs font-medium"
              >
                {title}
              </text>
            ))}
          <defs>
            {layout.links.map((link, i) => {
              const source = link.source as (typeof layout.nodes)[number]
              const target = link.target as (typeof layout.nodes)[number]
              return (
                <linearGradient
                  gradientUnits="userSpaceOnUse"
                  x1={source.x1}
                  x2={target.x0}
                  key={i}
                  id={prefix + i}
                >
                  <stop
                    data-color={source.color}
                    style={{
                      stopColor: 'var(--tone,' + palette[source.rank % palette.length] + ')',
                    }}
                  />
                  <stop
                    offset="1"
                    data-color={target.color}
                    style={{
                      stopColor: 'var(--tone,' + palette[target.rank % palette.length] + ')',
                    }}
                  />
                </linearGradient>
              )
            })}
          </defs>
          {layout.links.map((link, i) => (
            <path
              key={i}
              d={path(link) ?? ''}
              stroke={'url(#' + prefix + i + ')'}
              strokeWidth={Math.max(1, link.width!)}
              fill="none"
              opacity={active ? (hover === i ? 0.94 : 0.16) : 0.53}
              className="cursor-pointer focus-visible:outline-none"
              tabIndex={0}
              role="button"
              aria-label={describe(link)}
              onMouseEnter={() => highlight(i)}
              onMouseLeave={() => highlight(undefined)}
              onFocus={() => highlight(i)}
              onBlur={() => highlight(undefined)}
              onClick={() => open(link)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  open(link)
                }
              }}
            />
          ))}
          {layout.nodes.map((node) => {
            const last = node.layer === titles.length - 1
            const left = gutter > 6 ? node.layer === 0 : last
            const x = left ? node.x0! - 8 : node.x1! + 8
            const limit = Math.min(18, Math.floor(width / ((titles.length - 1) * 16)) - 4)
            const short =
              node.label.length > limit ? node.label.slice(0, limit - 1) + '…' : node.label
            return (
              <g key={node.id}>
                <rect
                  x={node.x0}
                  y={node.y0}
                  width={10}
                  height={Math.max(1, node.y1! - node.y0!)}
                  rx={2}
                  data-color={node.color}
                  style={{ fill: 'var(--tone,' + palette[node.rank % palette.length] + ')' }}
                />
                <text
                  x={x}
                  y={(node.y1! + node.y0!) / 2}
                  dy=".35em"
                  textAnchor={left ? 'end' : 'start'}
                  className="pointer-events-none fill-foreground text-xs font-medium"
                  style={{
                    paintOrder: 'stroke',
                    stroke: 'var(--card)',
                    strokeWidth: 4,
                    strokeLinejoin: 'round',
                  }}
                >
                  {short} · {node.count}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
        <span aria-live="polite" className="min-w-0 wrap-anywhere text-muted-foreground">
          {active ? describe(active) : 'Select a flow to see its applications.'}
        </span>
        <select
          aria-label="Inspect a flow"
          value=""
          onChange={(e) => {
            if (e.target.value) open(graph.links[Number(e.target.value)]!)
          }}
          className="field-control max-w-48"
        >
          <option value="">Inspect a flow</option>
          {titles.slice(0, -1).map((title, layer) => (
            <optgroup key={layer} label={title + ' → ' + titles[layer + 1]}>
              {graph.links.map((l, i) =>
                l.layer === layer ? (
                  <option key={i} value={i}>
                    {describe(l)}
                  </option>
                ) : null,
              )}
            </optgroup>
          ))}
        </select>
      </div>
    </>
  )
}
