import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ProfileComponent } from './components/profile/profile.component';
import { ClientComponent } from './components/client/client.component';
import { PetComponent } from './inventory/pet/pet.component';
import { BreedComponent } from './inventory/breed/breed.component';
import { ProductComponent } from './inventory/product/product.component';
import { OrderListComponent } from './order/components/order-list/order-list.component';
import { NewOrderComponent } from './order/components/new-order/new-order.component';
import { AppLayoutComponent } from './layout/app.layout.component';

const routes: Routes = [
  {
    path: '',
    component: AppLayoutComponent,
    children: [
      {
        path: '',
        redirectTo: 'products',
        pathMatch: 'full'
      },
      {
        path: 'profile',
        component: ProfileComponent
      },
      {
        path: 'products',
        component: ProductComponent
      },
      {
        path: 'producto',
        component: ProductComponent
      },
      {
        path: 'categories',
        component: BreedComponent
      },
      {
        path: 'categoria',
        component: BreedComponent
      },
      {
        path: 'pets',
        component: PetComponent
      },
      {
        path: 'breeds',
        component: BreedComponent
      },
      {
        path: 'orders',
        component: OrderListComponent
      },
      {
        path: 'orders/new',
        component: NewOrderComponent
      },
      {
        path: 'clients',
        component: ClientComponent
      },
      {
        path: 'users',
        component: ClientComponent
      },
      {
        path: 'roles',
        component: ProfileComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AdminRoutingModule { }
