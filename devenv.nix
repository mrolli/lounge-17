{ pkgs, ... }:

{
  # System dependencies (not available or not sensible via npm)
  packages = with pkgs; [
    typst
    typstyle
    tinymist
    pdfcpu
    imagemagick
    # scripts/inpaint.py: remove thumbnail text by interpolation
    (python3.withPackages (p: [ p.opencv4 ]))
    yaml-language-server
    vscode-langservers-extracted
  ];

  # fonts for ImageMagick labels (crop preview sheet)
  env.FONTCONFIG_FILE = pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; };

  languages = {
    javascript = {
      enable = true;
      package = pkgs.nodejs_22;
      pnpm = {
        enable = true;
        install.enable = true;
      };
    };
    typescript.enable = true;
    nix.enable = true;
  };

  scripts = {
    bar-dev.exec = "pnpm dev";
    bar-book.exec = "pnpm book";
    bar-new = {
      description = "Create a new data file from a template: bar-new <kind> <id>";
      exec = ''
        set -euo pipefail
        kind="''${1:?usage: bar-new <recipe|ingredient|category|tag|glass|source> <id>}"
        id="''${2:?usage: bar-new <kind> <id>}"
        case "$kind" in
          recipe) dir=recipes ;; ingredient) dir=ingredients ;; category) dir=categories ;;
          tag) dir=tags ;; glass) dir=glasses ;; source) dir=sources ;;
          *) echo "unknown kind: $kind" >&2; exit 1 ;;
        esac
        target="$DEVENV_ROOT/data/$dir/$id.yaml"
        if [ -e "$target" ]; then echo "exists: $target" >&2; exit 1; fi
        sed -e "s/__ID__/$id/g" -e "s/__DATE__/$(date +%F)/g" "$DEVENV_ROOT/data/_templates/$kind.yaml" > "$target"
        echo "created $target"
      '';
    };
  };

  processes.astro.exec = "pnpm dev";

  enterTest = ''
    pnpm check
    pnpm test
  '';

  git-hooks.hooks = {
    biome = {
      enable = true;
      # same paths biome.json ignores: biome fails when it gets only ignored files
      excludes = [
        "^schemas/"
        "^pnpm-lock\\.yaml$"
        "^\\.astro/"
      ];
    };
    yamllint = {
      enable = true;
      settings.configPath = ".yamllint.yaml";
    };
    typstyle.enable = true;
    nixfmt.enable = true;
    actionlint.enable = true;
    typos.enable = true;
    check-merge-conflicts.enable = true;
    end-of-file-fixer.enable = true;
    trim-trailing-whitespace.enable = true;
    check-added-large-files.enable = true;

    validate-data = {
      enable = true;
      name = "validate-data";
      description = "Validate data/ against schemas and references";
      entry = "pnpm --silent check:data";
      files = "^data/";
      pass_filenames = false;
    };
    schemas-fresh = {
      enable = true;
      name = "schemas-fresh";
      description = "Fail if generated JSON schemas are stale";
      entry = "bash -c 'pnpm --silent schemas && git diff --exit-code -- schemas/'";
      files = "^(src/schemas\\.ts|data/|schemas/)";
      pass_filenames = false;
    };
    favorites-form-fresh = {
      enable = true;
      name = "favorites-form-fresh";
      description = "Fail if the favorites issue form is stale";
      entry = "bash -c 'pnpm --silent favorites:form >/dev/null && git diff --exit-code -- .github/ISSUE_TEMPLATE/favorites.yml'";
      files = "^(data/recipes/|src/lib/favorites\\.ts|\\.github/ISSUE_TEMPLATE/favorites\\.yml)";
      pass_filenames = false;
    };
    astro-check = {
      enable = true;
      name = "astro-check";
      description = "Type-check the Astro project";
      entry = "pnpm --silent exec astro check";
      pass_filenames = false;
      stages = [ "pre-push" ];
    };
  };
}
