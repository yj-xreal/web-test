'use client';
import { useVisualController } from '../hooks/useVisualController';
const load0 = () => import('../animation/scenesController');
export default function ScenesMotion() {
  useVisualController(load0, '#scenes');
  return null;
}
