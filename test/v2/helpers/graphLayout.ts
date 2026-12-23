import { graphLayout } from 'spinal-model-graph';

// spinal-model-graph 4 (both layouts): a relation is its name, whatever its type; adding a child twice under one
// name with two types throws "Cannot add a child twice". On a converted hub (`npm run test:native` makes the nodes
// of the tests as such a hub keeps them) every relation is given back as PtrLst, and the maps of a node
// (children, parents) are made when asked: they are read only and what a test sets on them does not stay.

/** the nodes the tests make are nodes of a converted hub */
export function nativeLayout(): boolean {
  return graphLayout() === 'native';
}

/** the type the library gives back for a relation made with `type` */
export function typeOf(type: string): string {
  return nativeLayout() ? 'PtrLst' : type;
}
