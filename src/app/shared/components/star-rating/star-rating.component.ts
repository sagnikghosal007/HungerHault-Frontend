import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-star-rating',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="stars" [class.readonly]="readonly">
      @for (star of stars; track star) {
        <span
          class="star"
          [class.filled]="star <= (hovered() || value)"
          (mouseenter)="!readonly && hovered.set(star)"
          (mouseleave)="!readonly && hovered.set(0)"
          (click)="rate(star)"
        >★</span>
      }
    </div>
  `,
  styles: [`
    .stars { display: flex; gap: 2px; align-items: center; }
    .star {
      font-size: 28px;
      color: #d1d5db;
      cursor: pointer;
      transition: color 0.15s, transform 0.1s;
      line-height: 1;
    }
    .stars:not(.readonly) .star:hover { transform: scale(1.2); }
    .star.filled { color: #f59e0b; }
    .stars.readonly .star { cursor: default; font-size: 22px; }
  `]
})
export class StarRatingComponent {
  @Input() value = 0;
  @Input() readonly = false;
  @Output() ratingChange = new EventEmitter<number>();

  stars = [1, 2, 3, 4, 5];
  hovered = signal(0);

  rate(star: number) {
    if (!this.readonly) {
      this.value = star;
      this.ratingChange.emit(star);
    }
  }
}
