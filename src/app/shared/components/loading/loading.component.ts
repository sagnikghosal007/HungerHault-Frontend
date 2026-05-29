import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-loading',
  standalone: true,
  template: `
    <div class="loading-overlay">
      <div class="spinner"></div>
      @if (message) {
        <p style="margin-top:16px;color:var(--text-muted)">{{ message }}</p>
      }
    </div>
  `
})
export class LoadingComponent {
  @Input() message = '';
}
