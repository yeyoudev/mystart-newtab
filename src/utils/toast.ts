import { ref } from "vue";

export type ToastType = "info" | "success" | "warning" | "error";

export interface ToastMessage {
  id: number;
  text: string;
  type: ToastType;
}

export const toastQueue = ref<ToastMessage[]>([]);
let nextId = 1;

export function showToast(text: string, type: ToastType = "info", duration = 2600): void {
  const id = nextId++;
  toastQueue.value.push({ id, text, type });
  window.setTimeout(() => {
    toastQueue.value = toastQueue.value.filter(item => item.id !== id);
  }, duration);
}
