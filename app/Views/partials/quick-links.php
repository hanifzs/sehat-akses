<div class="quick-link-grid">
    <?php foreach ($quickLinks as $quickLink): ?>
        <a class="quick-link-card" href="<?= e(url($quickLink['path'])) ?>">
            <span class="quick-link-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24"><use href="<?= e(asset('images/ui-icons.svg') . '#' . $quickLink['icon']) ?>"></use></svg></span>
            <span class="quick-link-copy"><strong><?= e($quickLink['title']) ?></strong><small><?= e($quickLink['description']) ?></small></span>
            <span class="quick-link-arrow" aria-hidden="true">↗</span>
        </a>
    <?php endforeach; ?>
</div>
