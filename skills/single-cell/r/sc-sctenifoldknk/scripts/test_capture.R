# Exercise the actual manifold tracer with controlled network fixtures.
args <- commandArgs(TRUE)
expressions <- parse(file=args[1])
traceCall <- Filter(function(e) is.call(e) && identical(e[[1]],as.name('trace')),as.list(expressions))[[1]]
tracer <- eval(traceCall$tracer)
out <- tempfile('knk-capture-'); dir.create(out)
on.exit <- NULL
mode <- 'fixture'; target <- 'g1'; .capture <- new.env()
X <- diag(4); dimnames(X) <- list(paste0('g',1:4),paste0('g',1:4))
Y <- X; Y[target,] <- 0
eval(tracer)
stopifnot(jsonlite::fromJSON(file.path(out,'interpretation.json'))$interpretation_status=='PERTURBATION_COMPUTED')
X[target,] <- 0; Y <- X
eval(tracer)
stopifnot(jsonlite::fromJSON(file.path(out,'interpretation.json'))$interpretation_status=='WARN_NO_EFFECT')
Y[2,3] <- 1
stopifnot(inherits(try(eval(tracer),silent=TRUE),'try-error'))
Y <- X; Y[target,1] <- 1
stopifnot(inherits(try(eval(tracer),silent=TRUE),'try-error'))
cat('PASS: active perturbation, no effect, changed other row, nonzero KO target row\n')
unlink(out,recursive=TRUE)
