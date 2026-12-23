// mocha -r (npm run test:native): the nodes the tests make are made as a converted hub keeps them
// (spinal-model-graph 4, SpinalHub 4.7 --convert-graph to-native); without it they are classic, as with no hub
import { setGraphLayout } from 'spinal-model-graph';

setGraphLayout('native');
