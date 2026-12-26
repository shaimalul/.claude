import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';

export type BoxState = 'plain' | 'lit' | 'dim' | 'focus';

export type BoxData = { label: string; subtitle?: string; state: BoxState; code?: boolean; dashed?: boolean };
export type BoxNodeType = Node<BoxData, 'box'>;

/** The look of an item: the selected one, one on the lit path, one off it, or nothing lit */
export function boxState(id: string, lit: Set<string> | null, selected: string | null): BoxState {
  if (!lit) return 'plain';
  if (id === selected) return 'focus';
  return lit.has(id) ? 'lit' : 'dim';
}

/** One item on a canvas: its name (in mono when it is code) and one line under it; position shows its layer */
export function BoxNode({ data }: NodeProps<BoxNodeType>) {
  const classes = ['pm-box', `pm-box-${data.state}`, data.code ? 'pm-box-code' : '', data.dashed ? 'pm-box-dashed' : ''].filter(Boolean).join(' ');
  return (
    <div className={classes} title={data.subtitle ? `${data.label}\n${data.subtitle}` : data.label}>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <span className="pm-box-label">{data.label}</span>
      {data.subtitle ? <span className="pm-box-sub">{data.subtitle}</span> : null}
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </div>
  );
}

export const NODE_TYPES = { box: BoxNode };
