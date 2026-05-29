import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * FoodCoverComponent
 * —————————————————
 * Priority order for the image shown:
 *  1. `imageUrl` input — backend-stored URL or base64 data URL uploaded by restaurant owner
 *  2. Local asset match  — matches dish name against assets/dishes/ folder
 *  3. Gradient + emoji   — cuisine-coloured gradient with a food emoji
 */
@Component({
  selector: 'app-food-cover',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (imageUrl) {
      <img [src]="imageUrl" [alt]="name"
           class="food-cover-img" [style.height]="height"
           (error)="onImgError($event)" />
    } @else if (localImage) {
      <img [src]="localImage" [alt]="name"
           class="food-cover-img" [style.height]="height"
           (error)="onImgError($event)" />
    } @else {
      <div class="food-cover" [style.height]="height" [style.background]="gradient">
        <span class="food-cover-emoji" [style.fontSize]="emojiSize">{{ emoji }}</span>
      </div>
    }
  `,
  styles: [`
    .food-cover-img {
      width: 100%;
      object-fit: cover;
      display: block;
      border-radius: inherit;
    }
    .food-cover {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .food-cover-emoji {
      filter: drop-shadow(0 4px 10px rgba(0,0,0,0.25));
      user-select: none;
      transition: transform 0.3s ease;
    }
    :host:hover .food-cover-emoji { transform: scale(1.12) rotate(-5deg); }
  `]
})
export class FoodCoverComponent {
  @Input() cuisineType = '';
  @Input() name = '';
  @Input() height = '180px';
  @Input() emojiSize = '64px';
  /** Highest-priority: URL or base64 data URL from backend */
  @Input() imageUrl: string | null | undefined = null;

  /** When the imageUrl fails to load, fall back to gradient */
  imgError = false;
  onImgError(e: Event) {
    (e.target as HTMLImageElement).style.display = 'none';
    this.imgError = true;
  }

  // ── Local asset image matching ─────────────────────────────────────────────
  get localImage(): string | null {
    if (this.imageUrl) return null; // already handled above
    const n = this.name.toLowerCase().replace(/\s+/g, '');
    const map: Record<string, string> = {
      'butterchicken':       'assets/dishes/chickebuttermsala.webp',
      'chickenbuttermasala': 'assets/dishes/chickebuttermsala.webp',
      'chickebuttermsala':   'assets/dishes/chickebuttermsala.webp',
      'chickenbiryani':      'assets/dishes/chickenbiriyani.webp',
      'chickenbiriyani':     'assets/dishes/chickenbiriyani.webp',
      'chickenmeal':         'assets/dishes/chickenmeal.webp',
      'garlicbread':         'assets/dishes/garlicbread.webp',
      'paneerbuttermasala':  'assets/dishes/pannerbutermasala.webp',
      'pannerbuttermasala':  'assets/dishes/pannerbutermasala.webp',
      'pannerbutermasala':   'assets/dishes/pannerbutermasala.webp',
    };
    if (map[n]) return map[n];
    if (n.includes('butterchicken') || n.includes('chickenbuttermasala')) return map['butterchicken'];
    if (n.includes('biryani') || n.includes('biriyani')) return map['chickenbiryani'];
    if (n.includes('chickenmeal') || n.includes('chickenme')) return map['chickenmeal'];
    if (n.includes('garlicbread')) return map['garlicbread'];
    if (n.includes('paneer') || n.includes('panner')) return map['paneerbuttermasala'];
    return null;
  }

  // ── Emoji fallback ─────────────────────────────────────────────────────────
  get emoji(): string {
    const n = this.name.toLowerCase();
    const c = this.cuisineType.toLowerCase();
    if (n.includes('pizza')) return '🍕';
    if (n.includes('burger') || n.includes('sandwich')) return '🍔';
    if (n.includes('biryani') || n.includes('biriyani')) return '🍚';
    if (n.includes('noodle') || n.includes('hakka') || n.includes('chowmein')) return '🍜';
    if (n.includes('fried rice')) return '🍳';
    if (n.includes('pasta') || n.includes('spaghetti')) return '🍝';
    if (n.includes('dosa') || n.includes('idli') || n.includes('uttapam')) return '🥞';
    if (n.includes('naan') || n.includes('roti') || n.includes('paratha') || n.includes('bread')) return '🫓';
    if (n.includes('soup')) return '🥣';
    if (n.includes('salad')) return '🥗';
    if (n.includes('taco') || n.includes('burrito') || n.includes('wrap')) return '🌮';
    if (n.includes('sushi') || n.includes('roll')) return '🍱';
    if (n.includes('ice cream') || n.includes('dessert') || n.includes('cake')) return '🍦';
    if (n.includes('shake') || n.includes('juice') || n.includes('lassi')) return '🥤';
    if (n.includes('fish') || n.includes('prawn') || n.includes('shrimp')) return '🦐';
    if (n.includes('chicken')) return '🍗';
    if (n.includes('paneer') || n.includes('cheese')) return '🧀';
    if (n.includes('egg')) return '🍳';
    if (c.includes('pizza')) return '🍕';
    if (c.includes('burger')) return '🍔';
    if (c.includes('south indian')) return '🥞';
    if (c.includes('north indian') || c.includes('indian')) return '🍛';
    if (c.includes('chinese')) return '🥡';
    if (c.includes('italian')) return '🍝';
    if (c.includes('mexican')) return '🌮';
    if (c.includes('thai')) return '🍜';
    if (c.includes('continental')) return '🥗';
    return '🍽️';
  }

  get gradient(): string {
    const c = this.cuisineType.toLowerCase();
    const n = this.name.toLowerCase();
    if (n.includes('pizza') || c.includes('pizza')) return 'linear-gradient(135deg,#e63946 0%,#f4a261 100%)';
    if (n.includes('burger') || c.includes('burger')) return 'linear-gradient(135deg,#6d4c41 0%,#e07a00 100%)';
    if (n.includes('biryani') || n.includes('biriyani')) return 'linear-gradient(135deg,#e9c46a 0%,#e76f51 100%)';
    if (n.includes('pasta') || n.includes('spaghetti')) return 'linear-gradient(135deg,#457b9d 0%,#a8dadc 100%)';
    if (c.includes('south indian')) return 'linear-gradient(135deg,#2d6a4f 0%,#74c69d 100%)';
    if (c.includes('north indian') || c.includes('indian')) return 'linear-gradient(135deg,#e76f51 0%,#f4a261 100%)';
    if (c.includes('chinese')) return 'linear-gradient(135deg,#d62828 0%,#f77f00 100%)';
    if (c.includes('italian')) return 'linear-gradient(135deg,#2d6a4f 0%,#52b788 100%)';
    if (c.includes('mexican')) return 'linear-gradient(135deg,#e76f51 0%,#ffd166 100%)';
    if (c.includes('thai')) return 'linear-gradient(135deg,#1b4332 0%,#52b788 100%)';
    if (c.includes('continental')) return 'linear-gradient(135deg,#023e8a 0%,#48cae4 100%)';
    return 'linear-gradient(135deg,#667eea 0%,#764ba2 100%)';
  }
}
