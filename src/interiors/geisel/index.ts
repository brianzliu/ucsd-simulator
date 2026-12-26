import type { OpenRoom } from '../catalog';
import { Room } from '../room';
import { SITE } from './site';

export const open: OpenRoom = ({ from }) => new Room(SITE, { x: 0, y: 0, z: 0, yaw: 0 }).open(from);
