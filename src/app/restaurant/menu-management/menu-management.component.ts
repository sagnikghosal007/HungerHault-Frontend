import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FoodCoverComponent } from '../../shared/components/food-cover/food-cover.component';
import { MenuService } from '../../core/services/menu.service';
import { MenuResponseDTO } from '../../core/models/menu.model';

@Component({
  selector: 'app-menu-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, NavbarComponent, FoodCoverComponent],
  templateUrl: './menu-management.component.html',
  styleUrl: './menu-management.component.css'
})
export class MenuManagementComponent implements OnInit {
  private fb = inject(FormBuilder);
  private menuService = inject(MenuService);

  menuItems = signal<MenuResponseDTO[]>([]);
  showForm = signal(false);
  editingItem = signal<MenuResponseDTO | null>(null);
  loading = signal(false);
  error = signal('');
  success = signal('');

  // restaurantId comes from localStorage — entered manually by the owner
  // (no restaurant service exists in the backend)
  restaurantId = signal<number>(Number(localStorage.getItem('restaurantId') || '0'));
  restaurantIdInput = String(this.restaurantId() || '');
  showRestaurantIdPrompt = signal(this.restaurantId() === 0);

  /** Base64 data URL (or hosted URL) for the current form — uploaded by file picker */
  imageUrl = signal<string>('');
  imagePreviewName = signal<string>('');

  form = this.fb.group({
    name: ['', Validators.required],           // backend field is "name"
    description: ['', Validators.required],
    price: [0, [Validators.required, Validators.min(1)]],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    isVeg: [true],
    cuisineType: ['Indian', Validators.required],
    available: [true]
  });

  cuisineTypes = ['Indian', 'Chinese', 'Italian', 'Mexican', 'Thai', 'Continental', 'South Indian', 'North Indian'];

  ngOnInit() {
    if (this.restaurantId() > 0) {
      this.loadMenu();
    }
  }

  saveRestaurantId() {
    const id = Number(this.restaurantIdInput);
    if (!id || id <= 0) { this.error.set('Enter a valid Restaurant ID'); return; }
    localStorage.setItem('restaurantId', String(id));
    this.restaurantId.set(id);
    this.showRestaurantIdPrompt.set(false);
    this.error.set('');
    this.loadMenu();
  }

  loadMenu() {
    this.error.set('');
    this.menuService.getMenuByRestaurant(this.restaurantId()).subscribe({
      next: (page) => this.menuItems.set(page.content ?? []),
      error: (err) => {
        // 404 just means no items yet — show empty state, not an error
        if (err.status === 404) {
          this.menuItems.set([]);
        } else {
          this.error.set('Could not load menu. Make sure the Menu Service is running.');
        }
      }
    });
  }

  openAdd() {
    this.form.reset({ isVeg: true, available: true, cuisineType: 'Indian', price: 0, pincode: '' });
    this.editingItem.set(null);
    this.imageUrl.set('');
    this.imagePreviewName.set('');
    this.showForm.set(true);
  }

  openEdit(item: MenuResponseDTO) {
    this.editingItem.set(item);
    this.form.patchValue({
      name: item.name,
      description: item.description,
      price: item.price,
      pincode: item.pincode,
      isVeg: item.veg ?? item.isVeg ?? false,
      cuisineType: item.cuisineType,
      available: item.available
    });
    // Pre-fill image if item already has one
    this.imageUrl.set(item.imageUrl || '');
    this.imagePreviewName.set(item.imageUrl ? 'Current image' : '');
    this.showForm.set(true);
  }

  /** Called when user picks an image file — resizes + compresses then stores as base64 */
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set('Please select an image file (JPEG, PNG, WebP, etc.)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.error.set('Image must be smaller than 5 MB');
      return;
    }

    this.error.set('');
    this.imagePreviewName.set(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Resize to max 400×400 keeping aspect ratio, then compress to JPEG 60%
        // This keeps base64 output well under 100KB for any food photo
        const MAX = 400;
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round(height * MAX / width); width = MAX; }
          else                { width  = Math.round(width  * MAX / height); height = MAX; }
        }
        const canvas = document.createElement('canvas');
        canvas.width  = width;
        canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.6);
        this.imageUrl.set(compressed);
      };
      img.src = e.target!.result as string;
    };
    reader.readAsDataURL(file);
  }

  clearImage() {
    this.imageUrl.set('');
    this.imagePreviewName.set('');
  }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    const formVal = this.form.value;
    const editing = this.editingItem();

    // Defensive: send both "isVeg" and "veg" so the backend receives it
    // regardless of whether Jackson uses getter-derived ("veg") or setter-derived ("isVeg") name.
    const vegValue = formVal.isVeg ?? false;
    const payload = {
      name: formVal.name!,
      description: formVal.description!,
      price: formVal.price!,
      restaurantId: this.restaurantId(),  // required in body by backend
      pincode: formVal.pincode!,
      isVeg: vegValue,    // backend setter setIsVeg() → property "isVeg"
      veg: vegValue,      // backend getter isVeg()   → property "veg"
      cuisineType: formVal.cuisineType!,
      available: formVal.available ?? true,
      imageUrl: this.imageUrl() || undefined   // include base64 or hosted URL if set
    };

    const call = editing
      ? this.menuService.updateMenuItem(this.restaurantId(), editing.itemId, payload)
      : this.menuService.addMenuItem(this.restaurantId(), payload);

    call.subscribe({
      next: () => {
        this.loadMenu();
        this.showForm.set(false);
        this.loading.set(false);
        this.success.set('Item saved successfully!');
        setTimeout(() => this.success.set(''), 3000);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Failed to save item');
      }
    });
  }

  delete(item: MenuResponseDTO) {
    if (!confirm(`Delete "${item.name}"?`)) return;
    this.menuService.deleteMenuItem(this.restaurantId(), item.itemId).subscribe({
      next: () => this.loadMenu(),
      error: () => this.error.set('Failed to delete item')
    });
  }

  toggleAvailability(item: MenuResponseDTO) {
    this.menuService.updateAvailability(item.itemId, !item.available).subscribe({
      next: () => this.loadMenu()
    });
  }

  cancel() { this.showForm.set(false); this.editingItem.set(null); }
}
