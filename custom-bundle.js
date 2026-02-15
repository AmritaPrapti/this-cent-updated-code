/* assets/custom-bundle.js */
(function () {
  if (window.__CUSTOM_BUNDLE_INIT__) return;
  window.__CUSTOM_BUNDLE_INIT__ = true;

  document.addEventListener("DOMContentLoaded", function () {
    console.log("[BUNDLE] Initializing...");

    const bundleButtons = document.querySelectorAll(".bundle-button");
    const bundleWrapper = document.querySelector(".build-own-bundle");
    const oneItemButton = document.querySelector(".bundle-button--one-item");
    const moreItemsButton = document.querySelector(".bundle-button--more-items");
    
    // Find GemPages form (or theme form)
    const mainProductForm = document.querySelector('form[action*="/cart/add"]');
    
    if (!mainProductForm) {
      console.error("[BUNDLE] No product form found on page");
      return;
    }

    console.log("[BUNDLE] Found form:", mainProductForm);

    // ✅ Find button inside gp-button custom element
    const gpButtonElement = mainProductForm.querySelector('gp-button');
    const mainSubmitButton = gpButtonElement ? gpButtonElement.querySelector('button') : mainProductForm.querySelector('button[type="submit"]');
    
    console.log("[BUNDLE] Found gp-button element:", gpButtonElement);
    console.log("[BUNDLE] Found submit button:", mainSubmitButton);

    // Initially hide bundle
    if (bundleWrapper) bundleWrapper.style.display = "none";

    let isBundleMode = false;
    let originalInputs = [];

    // Toggle between one item and bundle mode
    bundleButtons.forEach((button) => {
      button.addEventListener("click", function () {
        bundleButtons.forEach((btn) => {
          btn.classList.remove("active");
          const radioDot = btn.querySelector(".radio-dot");
          if (radioDot) radioDot.style.opacity = "0";
        });

        this.classList.add("active");
        const activeDot = this.querySelector(".radio-dot");
        if (activeDot) activeDot.style.opacity = "1";

        if (this.classList.contains("bundle-button--more-items")) {
          // ✅ BUNDLE MODE
          isBundleMode = true;
          if (bundleWrapper) bundleWrapper.style.display = "block";
          
          console.log("[BUNDLE] Switched to BUNDLE mode");

          const activeOptionValue = getActiveOptionValue();
          if (activeOptionValue) {
            console.log("[BUNDLE] Active option value:", activeOptionValue);
          }
          
          // ✅ Auto-select first product with quantity 1
          autoSelectFirstProduct();
          
          // Remove original product inputs and inject bundle inputs
          updateFormInputs();
          
        } else {
          // ✅ ONE ITEM MODE
          isBundleMode = false;
          if (bundleWrapper) bundleWrapper.style.display = "none";
          
          console.log("[BUNDLE] Switched to ONE ITEM mode");
          
          // Restore original inputs
          restoreOriginalInputs();
        }
      });
    });

    // Set initial radio dot
    if (oneItemButton?.classList.contains("active")) {
      const activeDot = oneItemButton.querySelector(".radio-dot");
      if (activeDot) activeDot.style.opacity = "1";
    }

    const quantitySelectors = document.querySelectorAll(".custom-quantity-selector");
    
        // --- Search by product title (client-side) ---
    const searchInput = document.querySelector(".bundle-search-input");
    const bundleProducts = Array.from(document.querySelectorAll(".bundle-product"));

    // Cache each card title for faster filtering
    const productIndex = bundleProducts.map((el) => {
      const titleEl = el.querySelector("h3");
      return {
        el,
        title: (titleEl?.textContent || "").trim().toLowerCase(),
      };
    });

    function applySearch(query) {
      const q = (query || "").trim().toLowerCase();

      productIndex.forEach(({ el, title }) => {
        // show all if empty search
        const match = !q || title.includes(q);
        el.style.display = match ? "" : "none";
      });
    }

    if (searchInput) {
      let t = null;
      searchInput.addEventListener("input", (e) => {
        // small debounce for performance with lots of products
        clearTimeout(t);
        t = setTimeout(() => applySearch(e.target.value), 120);
      });

      // Optional: ESC clears search
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          searchInput.value = "";
          applySearch("");
        }
      });
    }


    // Update stepper visual
    function updateStepper() {
      const stepperSteps = document.querySelectorAll(".stepper-step");
      const stepperLines = document.querySelectorAll(".stepper-line");

      let totalQuantity = 0;
      quantitySelectors.forEach((selector) => {
        if (!selector.classList.contains("hidden")) {
          const quantityValue = selector.querySelector(".quantity-value");
          if (quantityValue) totalQuantity += parseInt(quantityValue.textContent || "0", 10);
        }
      });

      stepperSteps.forEach((step) => {
        const stepNumber = parseInt(step.dataset.step || "0", 10);
        if (totalQuantity >= stepNumber) step.classList.add("active");
        else step.classList.remove("active");
      });

      stepperLines.forEach((line, index) => {
        if (totalQuantity >= index + 2) line.classList.add("active");
        else line.classList.remove("active");
      });
    }

    // ✅ Core function: Update form inputs based on selected products
    function updateFormInputs() {
      if (!isBundleMode) return;

      // Save original inputs first time
      if (originalInputs.length === 0) {
        saveOriginalInputs();
      }

      // Remove ALL existing inputs from form
      removeAllProductInputs();

      // Get selected bundle items
      const bundleItems = getSelectedBundleItems();
      
      console.log("[BUNDLE] Selected items:", bundleItems);

      // Validate minimum
      if (bundleItems.length > 0 && getTotalQuantity() < 2) {
        showError("Please add at least 2 items to build a bundle.");
        return false;
      } else {
        hideError();
      }

      // Inject new inputs for bundle items
      if (bundleItems.length > 0) {
        injectBundleInputs(bundleItems);
      }

      return true;
    }

    // Save original form inputs (current product)
    function saveOriginalInputs() {
      const inputs = mainProductForm.querySelectorAll('input[name="id"], input[name="quantity"], input[name^="properties"]');
      
      originalInputs = Array.from(inputs).map(input => ({
        name: input.name,
        value: input.value,
        type: input.type
      }));

      console.log("[BUNDLE] Saved original inputs:", originalInputs);
    }

    // Remove all product-related inputs from form
    function removeAllProductInputs() {
      const inputs = mainProductForm.querySelectorAll('input[name="id"], input[name="quantity"], input[name^="properties"], input[name^="items"]');
      inputs.forEach(input => input.remove());
      
      console.log("[BUNDLE] Removed all product inputs");
    }

    // Restore original single product inputs
    function restoreOriginalInputs() {
      removeAllProductInputs();

      originalInputs.forEach(({ name, value, type }) => {
        const input = document.createElement('input');
        input.type = type || 'hidden';
        input.name = name;
        input.value = value;
        mainProductForm.appendChild(input);
      });

      console.log("[BUNDLE] Restored original inputs");
    }

    // Inject bundle item inputs into form
    function injectBundleInputs(items) {
      items.forEach((item, index) => {
        // Create id input
        const idInput = document.createElement('input');
        idInput.type = 'hidden';
        idInput.name = `items[${index}][id]`;
        idInput.value = item.variantId;
        mainProductForm.appendChild(idInput);

        // Create quantity input
        const qtyInput = document.createElement('input');
        qtyInput.type = 'hidden';
        qtyInput.name = `items[${index}][quantity]`;
        qtyInput.value = item.quantity;
        mainProductForm.appendChild(qtyInput);
      });

      console.log("[BUNDLE] Injected bundle inputs:", items);
    }

    function getActiveOptionValue() {
      const activeInner = document.querySelector('.option-item-active .option-item-inner');
      const optionValue = activeInner?.getAttribute('option-name-value');
      return optionValue ? optionValue.trim().toLowerCase() : '';
    }

    function getSelectedVariantLabel() {
      return getActiveOptionValue();
    }

    function getVariantIds(selector) {
      const directId1 = selector?.getAttribute('data-variant-id-1');
      const directId2 = selector?.getAttribute('data-variant-id-2');

      if (directId1 || directId2) {
        return { variantId1: directId1, variantId2: directId2 };
      }

      const productRoot = selector?.closest('.bundle-product');
      const fallbackSource = productRoot?.querySelector('.add-bundle');

      return {
        variantId1: fallbackSource?.getAttribute('data-variant-id-1'),
        variantId2: fallbackSource?.getAttribute('data-variant-id-2')
      };
    }

    function resolveBundleVariantId(selector) {
      const label = getSelectedVariantLabel();
      const { variantId1, variantId2 } = getVariantIds(selector);

      console.log("[BUNDLE] Resolving variant ID for label:", label, "VariantId1:", variantId1, "VariantId2:", variantId2);

      console.log("includes 100?", label?.includes('100'), "includes 50?", label?.includes('50'));
      
      if (label && label.includes('100') && variantId1) return variantId1;
      if (label && label.includes('50') && variantId2) return variantId2;

      return selector.dataset.variantId || variantId1 || variantId2;
    }

    // Get selected bundle items from UI
    function getSelectedBundleItems() {
      const items = [];
      
      quantitySelectors.forEach((selector) => {
        if (selector.classList.contains("hidden")) return;

        const quantityValue = selector.querySelector(".quantity-value");
        const quantity = parseInt(quantityValue?.textContent || "0", 10);

        if (quantity > 0) {
          const variantId = resolveBundleVariantId(selector);
          if (variantId) {
            items.push({
              variantId: variantId,
              quantity: quantity
            });
          }
        }
      });

      return items;
    }

    // Get total quantity
    function getTotalQuantity() {
      let total = 0;
      quantitySelectors.forEach((selector) => {
        if (!selector.classList.contains("hidden")) {
          const quantityValue = selector.querySelector(".quantity-value");
          total += parseInt(quantityValue?.textContent || "0", 10);
        }
      });
      return total;
    }

    // Show error message
    function showError(message) {
      const errorWrapper = document.querySelector(".bundle-form__error-message-wrapper");
      const errorMessage = document.querySelector(".bundle-form__error-message");
      
      if (errorWrapper && errorMessage) {
        errorMessage.textContent = message;
        errorWrapper.removeAttribute("hidden");
      }
    }

    // Hide error message
    function hideError() {
      const errorWrapper = document.querySelector(".bundle-form__error-message-wrapper");
      if (errorWrapper) {
        errorWrapper.setAttribute("hidden", "");
      }
    }

    // ✅ Auto-select first product when entering bundle mode
    function autoSelectFirstProduct() {
      // Find the first bundle product (current page product)
      const firstBundleProduct = document.querySelector(".bundle-product");
      if (!firstBundleProduct) return;

      const addButton = firstBundleProduct.querySelector(".add-bundle");
      const quantitySelector = firstBundleProduct.querySelector(".custom-quantity-selector");
      const quantityValue = quantitySelector?.querySelector(".quantity-value");

      if (!addButton || !quantitySelector || !quantityValue) return;

      // Ensure it's visible (it should be by default from Liquid)
      addButton.classList.add("hidden");
      quantitySelector.classList.remove("hidden");
      
      // Reset to 1 if user had changed it
      quantityValue.textContent = "1";

      console.log("[BUNDLE] First product set to quantity 1");

      // Update UI
      updateStepper();
    }

    // Quantity selector +/- buttons
    quantitySelectors.forEach((selector) => {
      const minusBtn = selector.querySelector("button:first-child");
      const plusBtn = selector.querySelector("button:last-child");
      const quantityValue = selector.querySelector(".quantity-value");

      if (!minusBtn || !plusBtn || !quantityValue) return;

      minusBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();

        const resolvedVariantId = resolveBundleVariantId(selector);
        if (resolvedVariantId) selector.dataset.variantId = resolvedVariantId;
        
        let currentValue = parseInt(quantityValue.textContent || "0", 10);
        if (currentValue > 0) {
          const nextVal = currentValue - 1;
          quantityValue.textContent = String(nextVal);

          if (nextVal === 0) {
            const parent = selector.parentElement;
            const addBtn = parent?.querySelector(".add-bundle");
            if (addBtn) addBtn.classList.remove("hidden");
            selector.classList.add("hidden");
          }

          updateStepper();
          updateFormInputs();
        }
      });

      plusBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();

        const resolvedVariantId = resolveBundleVariantId(selector);
        if (resolvedVariantId) selector.dataset.variantId = resolvedVariantId;
        
        let currentValue = parseInt(quantityValue.textContent || "0", 10);
        quantityValue.textContent = String(currentValue + 1);

        updateStepper();
        updateFormInputs();
      });
    });

    // Add bundle buttons
    const addBundleButtons = document.querySelectorAll(".add-bundle");
    addBundleButtons.forEach((addBtn) => {
      addBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        
        const parent = this.parentElement;
        const quantitySelector = parent?.querySelector(".custom-quantity-selector");
        if (!quantitySelector) return;

        const activeOptionValue = getActiveOptionValue();
        if (activeOptionValue) {
          console.log("[BUNDLE] Active option value (add):", activeOptionValue);
        }

        const resolvedVariantId = resolveBundleVariantId(quantitySelector);
        if (resolvedVariantId) {
          quantitySelector.dataset.variantId = resolvedVariantId;
          this.dataset.variantId = resolvedVariantId;
        }

        this.classList.add("hidden");
        quantitySelector.classList.remove("hidden");

        const quantityValue = quantitySelector.querySelector(".quantity-value");
        if (quantityValue) quantityValue.textContent = "1";

        updateStepper();
        updateFormInputs();
      });
    });

    // ✅ Intercept form submission to validate
    if (mainProductForm) {
      mainProductForm.addEventListener("submit", function(e) {
        if (isBundleMode) {
          const items = getSelectedBundleItems();
          const totalQty = getTotalQuantity();
          
          console.log("[BUNDLE] Form submitting in bundle mode. Items:", items, "Total qty:", totalQty);
          
          if (totalQty < 2) {
            e.preventDefault();
            e.stopPropagation();
            showError("Please add at least 2 items to build a bundle.");
            return false;
          }
          
          // Update inputs one last time
          updateFormInputs();
        }
      });
    }

    // ✅ Add click listener to button inside gp-button element
    if (mainSubmitButton) {
      console.log("[BUNDLE] Adding reset listener to submit button inside gp-button");
      
      mainSubmitButton.addEventListener('click', function() {
        if (isBundleMode) {
          console.log("[BUNDLE] Submit button clicked in bundle mode");
          
          // Reset after delay (allows time for cart to add items)
          setTimeout(() => {
            console.log("[BUNDLE] Resetting bundle after submit...");
            resetBundle();
          }, 1500);
        }
      });
    } else {
      console.warn("[BUNDLE] Submit button not found for reset listener");
      
      // ✅ Fallback: Try to find it after a delay (in case gp-button loads slowly)
      setTimeout(() => {
        const gpBtn = mainProductForm.querySelector('gp-button');
        const btn = gpBtn ? gpBtn.querySelector('button') : null;
        
        if (btn) {
          console.log("[BUNDLE] Found button on retry:", btn);
          btn.addEventListener('click', function() {
            if (isBundleMode) {
              console.log("[BUNDLE] Submit clicked (delayed attach)");
              setTimeout(() => resetBundle(), 1500);
            }
          });
        }
      }, 1000);
    }

    // Reset bundle to initial state
    function resetBundle() {
      console.log("[BUNDLE] Resetting bundle UI...");
      
      quantitySelectors.forEach((selector, index) => {
        const quantityValue = selector.querySelector(".quantity-value");
        const parent = selector.parentElement;
        const addBtn = parent?.querySelector(".add-bundle");

        // First product (index 0) stays visible with qty 1
        if (index === 0) {
          selector.classList.remove("hidden");
          if (addBtn) addBtn.classList.add("hidden");
          if (quantityValue) quantityValue.textContent = "1";
        } else {
          // Other products reset to "Add +" button
          selector.classList.add("hidden");
          if (addBtn) addBtn.classList.remove("hidden");
          if (quantityValue) quantityValue.textContent = "1";
        }
      });

      updateStepper();
      if (isBundleMode) {
        updateFormInputs();
      }
      
      hideError();
      
      console.log("[BUNDLE] ✅ Bundle reset complete");
    }

    updateStepper();
    
    console.log("[BUNDLE] ✅ Initialized successfully");
  });
})();