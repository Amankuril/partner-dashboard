import { useAuth } from '../context/AuthContext';

/** The words that differ between a restaurant and a grocery partner (Aodo utils/vertical.js). */
const WORDS = {
  restaurant: {
    isQc: false, outlet: 'outlet', Outlet: 'Outlet', outlets: 'outlets', Outlets: 'Outlets', item: 'dish', Item: 'Dish', items: 'dishes', Items: 'Dishes',
    menu: 'menu', Menu: 'Menu', prep: 'Preparation', partner: 'Restaurant', kitchen: 'Kitchen',
  },
  grocery: {
    isQc: true, outlet: 'store', Outlet: 'Store', outlets: 'stores', Outlets: 'Stores', item: 'product', Item: 'Product', items: 'products', Items: 'Products',
    menu: 'catalog', Menu: 'Products', prep: 'Packing', partner: 'Grocery', kitchen: 'Store',
  },
};

export const vocabFor = type => WORDS[type] || WORDS.restaurant;
export const useVocab = () => vocabFor(useAuth().partner?.type);
