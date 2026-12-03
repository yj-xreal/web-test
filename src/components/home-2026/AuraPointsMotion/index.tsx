'use client';
import { useVisualController } from '../hooks/useVisualController';
const load0 = () => import('../animation/aurapointsController');
export default function AuraPointsMotion() {
  useVisualController(load0, '.aura-points-section');
  return null;
}
