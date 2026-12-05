import type { ReactNode } from "react";
import { MarketCard, MarketWishlistButton } from "./MarketplaceUI";
import type { MarketProduct } from "../domain/marketplace";
import "../foundry-commerce.css";

type ProductCreator = { id: string; name: string; slug?: string };

/** The catalogue's results: a card per product, three across on wide screens. `after` (the
 * invitation to list a product, shown when results are few) takes the rest of the last row. */
export function MarketplaceDirectory({
  products,
  creators,
  wishlistedIds,
  onSaved,
  after
}: {
  products: MarketProduct[];
  creators: ProductCreator[];
  wishlistedIds: string[];
  onSaved: () => Promise<unknown>;
  after?: ReactNode;
}) {
  return (
    <div className="market-results">
      <div className="market-grid" aria-label="Marketplace products" role="group">
        {products.map((product, index) => (
          <MarketCard
            key={product.id}
            product={product}
            creator={creators.find(profile => profile.id === product.ownerId)}
            priority={index < 3}
            action={
              <MarketWishlistButton
                product={product}
                saved={wishlistedIds.includes(product.id)}
                onSaved={onSaved}
              />
            }
          />
        ))}
        {after}
      </div>
    </div>
  );
}
