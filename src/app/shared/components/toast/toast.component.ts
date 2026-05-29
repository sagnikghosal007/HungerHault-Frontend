import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container">
      @for (toast of ns.toasts(); track toast.id) {
        <div class="toast toast-{{ toast.type }}" (click)="ns.dismiss(toast.id)">
          <span class="toast-icon">{{ icon(toast.type) }}</span>
          <span class="toast-msg">{{ toast.message }}</span>
          <button class="toast-close">✕</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      top: 80px;
      right: 20px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 360px;
    }
    .toast {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 14px 16px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.15);
      cursor: pointer;
      animation: slide-in 0.3s ease;
      font-size: 14px;
      line-height: 1.4;
      font-weight: 500;
    }
    @keyframes slide-in {
      from { opacity: 0; transform: translateX(60px); }
      to   { opacity: 1; transform: translateX(0); }
    }
    .toast-success { background: #f0fdf4; border: 1.5px solid #86efac; color: #166534; }
    .toast-info    { background: #eff6ff; border: 1.5px solid #93c5fd; color: #1e40af; }
    .toast-warning { background: #fffbeb; border: 1.5px solid #fcd34d; color: #92400e; }
    .toast-error   { background: #fef2f2; border: 1.5px solid #fca5a5; color: #991b1b; }
    .toast-icon    { font-size: 18px; flex-shrink: 0; }
    .toast-msg     { flex: 1; }
    .toast-close   { background: none; border: none; cursor: pointer; font-size: 12px; opacity: 0.5; padding: 0; }
    .toast-close:hover { opacity: 1; }
  `]
})
export class ToastComponent {
  ns = inject(NotificationService);
  icon(type: string): string {
    return { success: '✅', info: 'ℹ️', warning: '⚠️', error: '❌' }[type] ?? 'ℹ️';
  }
}
