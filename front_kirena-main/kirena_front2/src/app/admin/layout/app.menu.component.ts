import { OnInit } from '@angular/core';
import { Component } from '@angular/core';
import { LayoutService } from './service/app.layout.service';

@Component({
    selector: 'app-menu',
    templateUrl: './app.menu.component.html'
})
export class AppMenuComponent implements OnInit {

    model: any[] = [];

    constructor(public layoutService: LayoutService) { }

    ngOnInit() {
        this.model = [
            {
                label: 'Administración',
                items: [
                    { label: 'Inicio', icon: 'pi pi-fw pi-home', routerLink: ['/admin'] },
                    { label: 'Perfil', icon: 'pi pi-fw pi-user', routerLink: ['/admin/profile'] }
                ]
            },
            {
                label: 'Inventario',
                items: [
                    { label: 'Categorías', icon: 'pi pi-fw pi-tags', routerLink: ['/admin/categories'] },
                    { label: 'Productos', icon: 'pi pi-fw pi-shopping-bag', routerLink: ['/admin/products'] }
                ]
            },
            {
                label: 'Pedidos',
                items: [
                    { label: 'Lista de pedidos', icon: 'pi pi-fw pi-eye', routerLink: ['/admin/orders'], badge: 'NUEVO' },
                    { label: 'Nuevo pedido', icon: 'pi pi-fw pi-plus', routerLink: ['/admin/orders/new'], badge: 'NUEVO' },
                    { label: 'Clientes', icon: 'pi pi-fw pi-users', routerLink: ['/admin/clients'], badge: 'NUEVO' },
                ]
            },
            {
                label: 'Usuarios y Roles',
                items: [
                    { label: 'Usuarios', icon: 'pi pi-fw pi-users', routerLink: ['/admin/users'] },
                    { label: 'Roles', icon: 'pi pi-fw pi-key', routerLink: ['/admin/roles'] },
                ]
            },
        ];
    }
}
