import { Component, inject, signal, ViewChild, ElementRef, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, NavbarComponent, CommonModule],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
  private fb   = inject(FormBuilder);
  private auth = inject(AuthService);

  loading      = signal(false);
  error        = signal('');
  showPassword = signal(false);

  @ViewChild('pwdField') pwdField!: ElementRef<HTMLInputElement>;

  roles = [
    { value: 'CUSTOMER',         label: 'Customer' },
    { value: 'RESTAURANT_OWNER', label: 'Restaurant Owner' },
    { value: 'DELIVERY_AGENT',   label: 'Delivery Agent' }
  ];

  form = this.fb.group({
    name:     ['', [Validators.required, Validators.minLength(2)]],
    email:    ['', [Validators.required, Validators.email]],
    password: ['', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/)
    ]],
    phone:    ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    address:  ['', Validators.required],
    pincode:  ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    role:     ['CUSTOMER', Validators.required]
  });

  togglePassword() {
    const el = this.pwdField.nativeElement;
    el.type = el.type === 'password' ? 'text' : 'password';
    this.showPassword.set(el.type === 'text');
  }

  onSubmit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');

    this.auth.register(this.form.value as any).subscribe({
      next: () => { this.loading.set(false); this.auth.redirectBasedOnRole(); },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Registration failed. Please try again.');
      }
    });
  }

  f(name: string) { return this.form.get(name); }
}
