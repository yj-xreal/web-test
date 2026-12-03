'use client';
import { useVisualController } from '../hooks/useVisualController';

const load0 = () => import('../animation/lineupController');

export default function LineupMotion() {
  useVisualController(load0);
  return null;
}
