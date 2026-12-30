

import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { RestaurantService } from '../../core/services/restaurant.service';
import { ProductService } from '../../core/services/product.service';

import { Restaurant } from '../../core/models/restaurant.model';
import { Product } from '../../core/models/product.model';
import { CartService } from '../../core/services/cart.service';

import QRCode from 'qrcode';

@Component({
  selector: 'app-restaurant-detail',
  imports: [RouterLink],
  templateUrl: './restaurant-detail.html',
  styleUrl: './restaurant-detail.css'
})
export class RestaurantDetail implements OnInit {

  restaurant: Restaurant | undefined;
  products: Product[] = [];

  categories: string[] = [];
  selectedCategory = 'Todos';

  loading = true;
  error = '';


  searchTerm = '';
  // Código QR de la tienda
  isQrFlipped = false;
  qrCodeDataUrl = '';
  qrError = '';
  private readonly publicBaseUrl = 'https://el-portal-jalapa.pages.dev';

  onSearchChange(value: string): void {
    this.searchTerm = value;
    this.selectedCategory = 'Todos';
    this.cdr.markForCheck();
  }

  async toggleQrCard(): Promise<void> {
    if (!this.restaurant) return;

    if (!this.qrCodeDataUrl) {
      const restaurantUrl =
        `${this.publicBaseUrl}/restaurants/${this.restaurant.id}`;

      try {
        this.qrCodeDataUrl = await QRCode.toDataURL(restaurantUrl, {
          width: 320,
          margin: 2,
          color: {
           dark: '#102642',
           light: '#f7f5ed'
          }
        });

        this.qrError = '';
     } catch (error) {
        console.error('Error generando el código QR:', error);
        this.qrError = 'No se pudo generar el código QR.';
        this.cdr.markForCheck();
        return;
      }
    }

    this.isQrFlipped = !this.isQrFlipped;
    this.cdr.markForCheck();
  }

  downloadQr(): void {
    if (!this.qrCodeDataUrl || !this.restaurant) return;

    const link = document.createElement('a');
    link.href = this.qrCodeDataUrl;
    link.download = `QR-${this.restaurant.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')}.png`;

    link.click();
  }

  constructor(
    private route: ActivatedRoute,
    private restaurantService: RestaurantService,
    private productService: ProductService,
    private cartService: CartService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const id = Number(
      this.route.snapshot.paramMap.get('id')
    );

    if (!Number.isInteger(id) || id <= 0) {
      this.error = 'El identificador de la tienda no es válido.';
      this.loading = false;
      return;
    }

    this.restaurantService.getRestaurantById(id).subscribe({
      next: (restaurant) => {
        this.restaurant = restaurant;
        this.cdr.markForCheck();

        if (!restaurant) {
          this.loading = false;
          this.cdr.markForCheck();
          return;
        }

        this.productService.getProductsByRestaurant(id).subscribe({
          next: (products) => {
            this.products = products;

            this.categories = [
              ...new Set(
                products.map(product =>
                  product.category?.trim() || 'General'
                )
              )
            ];

            this.loading = false;
            this.cdr.markForCheck();
          },
          error: (error) => {
            console.error('Error al cargar productos:', error);
            this.error = 'No se pudieron cargar los productos de esta tienda.';
            this.loading = false;
            this.cdr.markForCheck();
          }
        });
      },
      error: (error) => {
        console.error('Error al cargar la tienda:', error);
        this.error = 'No se pudo cargar la información de la tienda.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }

  get filteredProducts(): Product[] {
    let result = this.products;

    // Filtrar por categoría
    if (this.selectedCategory !== 'Todos') {
      result = result.filter(product =>
        (product.category?.trim() || 'General') === this.selectedCategory
      );
    }

    // Normalizar búsqueda
    const query = this.searchTerm
      .trim()
      .toLocaleLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (!query) {
      return result;
    }

    // Buscar por nombre, categoría o precio
    return result.filter(product => {
      const name = (product.name || '')
        .toLocaleLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      const category = (product.category || 'General')
        .toLocaleLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      const price = String(product.price);
      const formattedPrice = Number(product.price).toFixed(2);

      return (
        name.includes(query) ||
        category.includes(query) ||
        price.includes(query) ||
        formattedPrice.includes(query)
      );
    });
  }

  selectCategory(category: string): void {
    this.selectedCategory = category;
    this.cdr.markForCheck();
  }

  addToCart(product: Product): void {
    this.cartService.addProduct(product);
  }
}
