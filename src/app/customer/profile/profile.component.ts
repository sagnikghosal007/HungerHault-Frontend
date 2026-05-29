import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { CustomerService } from '../../core/services/customer.service';
import { AuthService } from '../../core/services/auth.service';
import { CustomerProfileResponse } from '../../core/models/customer.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NavbarComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  private fb = inject(FormBuilder);
  private customerService = inject(CustomerService);
  private auth = inject(AuthService);

  profile = signal<CustomerProfileResponse | null>(null);
  loading = signal(false);
  editing = signal(false);
  success = signal('');
  error = signal('');

  form = this.fb.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    address: ['', Validators.required],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });

  ngOnInit() {
    this.customerService.getMyProfile().subscribe({
      next: (p) => { this.profile.set(p); this.form.patchValue(p); }
    });
  }

  save() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.customerService.updateProfile(this.form.value as any).subscribe({
      next: (p) => { this.profile.set(p); this.loading.set(false); this.editing.set(false); this.success.set('Profile updated!'); setTimeout(() => this.success.set(''), 3000); },
      error: () => { this.loading.set(false); this.error.set('Failed to update profile'); }
    });
  }

  logout() { this.auth.logout(); }
}
